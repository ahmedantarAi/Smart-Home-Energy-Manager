package com.smarthome;

import com.smarthome.exceptions.BatteryDepletedException;
import com.smarthome.exceptions.OverloadException;
import com.smarthome.io.HomeFileManager;
import com.smarthome.model.Appliance;
import com.smarthome.model.BatteryBank;
import com.smarthome.model.CriticalAppliance;
import com.smarthome.model.GridConnection;
import com.smarthome.model.HourlySnapshot;
import com.smarthome.model.NonCriticalAppliance;
import com.smarthome.model.SmartHome;
import com.smarthome.model.SolarPanel;
import com.smarthome.model.Weather;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;

import static org.junit.jupiter.api.Assertions.*;

class SmartHomeTest {

    @Test
    void polymorphismAndInheritanceWorkInSingleApplianceList() {
        SmartHome home = new SmartHome(new SolarPanel(), new BatteryBank(), new GridConnection());
        Appliance crit = new CriticalAppliance("C-1", "Medical Pump", 0.50);
        Appliance nonCrit = new NonCriticalAppliance("N-1", "Heater", 2.00);
        crit.turnOn();
        nonCrit.turnOn();

        home.addAppliance(crit);
        home.addAppliance(nonCrit);

        ArrayList<Appliance> list = home.getAppliances();
        assertEquals(2, list.size());
        assertTrue(list.get(0).isCritical());
        assertFalse(list.get(1).isCritical());
        assertEquals(0.50, list.get(0).consumePowerKw(), 1e-6);
        assertEquals(2.00, list.get(1).getCurrentPowerKw(), 1e-6);
        assertEquals(2.50, home.getTotalLoadKw(), 1e-6);
    }

    @Test
    void comparableAndSmartEcoModeShedHeaviestNonCriticalOnly() {
        SmartHome home = SmartHome.createDefaultHome();
        // Default active non-criticals: TV (0.10 kW) and Air Conditioner (1.50 kW)
        Appliance shedFirst = home.applyEcoMode();
        assertNotNull(shedFirst);
        assertEquals("APP-AC", shedFirst.getId());
        assertFalse(shedFirst.isActive());

        Appliance shedSecond = home.applyEcoMode();
        assertNotNull(shedSecond);
        assertEquals("APP-TV", shedSecond.getId());
        assertFalse(shedSecond.isActive());

        // No more active non-criticals; criticals stay ON
        assertNull(home.applyEcoMode());
        assertTrue(home.findApplianceById("APP-REF").isActive());
        assertTrue(home.findApplianceById("APP-LGT").isActive());
        assertTrue(home.findApplianceById("APP-WIF").isActive());

        // Verify Comparable ordering directly
        ArrayList<Appliance> sortable = home.getAppliances();
        Collections.sort(sortable);
        for (int i = 1; i < sortable.size(); i++) {
            assertTrue(sortable.get(i - 1).getRatedPowerKw() <= sortable.get(i).getRatedPowerKw());
        }
    }

    @Test
    void cloneablePerformsDeepCopyOfMutableDate() throws Exception {
        SmartHome home = SmartHome.createDefaultHome();
        Appliance original = home.findApplianceById("APP-AC");
        Date originalDate = original.getDateAdded();
        assertNotNull(originalDate);

        Appliance cloned = home.cloneAppliance("APP-AC");
        assertNotSame(original, cloned);
        assertEquals(original.getRatedPowerKw(), cloned.getRatedPowerKw(), 1e-6);
        assertFalse(cloned.isActive());
        assertNotSame(originalDate, cloned.getDateAdded());

        // Mutating cloned Date via setter or retrieved copy must not affect original
        Date shifted = new Date(originalDate.getTime() + 86_400_000L);
        cloned.setDateAdded(shifted);
        assertNotEquals(shifted.getTime(), original.getDateAdded().getTime());
    }

    @Test
    void twentyFourHourSimulationTracksSolarSavingsAndCo2() throws Exception {
        SmartHome home = SmartHome.createDefaultHome();
        home.setCurrentWeather(Weather.SUNNY);

        for (int i = 0; i < 24; i++) {
            HourlySnapshot snap = home.simulateHour();
            assertNotNull(snap);
        }

        assertEquals(24, home.getTotalSimulatedHours());
        assertEquals(2, home.getDayNumber());
        assertEquals(6, home.getCurrentHour());
        assertEquals(24, home.getHourlyHistory().size());

        assertTrue(home.getTotalSolarProducedKwh() > 0.0);
        assertTrue(home.getCleanEnergyPercentage() > 0.0);
        assertTrue(home.getTotalCostSavedEgp() > 0.0);
        assertTrue(home.getCo2PreventedKg() > 0.0);
        assertEquals(
                home.getCleanEnergyDeliveredKwh() * home.getGridConnection().getPricePerKwh(),
                home.getTotalCostSavedEgp(),
                1e-6);
    }

    @Test
    void overloadExceptionThrownWhenExceedingGridCapacity() {
        SmartHome home = SmartHome.createDefaultHome();
        Appliance megaLoad = new NonCriticalAppliance("APP-MEGA", "EV Fast Charger", 12.0);
        home.addAppliance(megaLoad);

        OverloadException ex = assertThrows(OverloadException.class,
                () -> home.toggleAppliance("APP-MEGA", true));
        assertTrue(ex.getExcessLoadKw() > 0.0);
        assertFalse(megaLoad.isActive());
    }

    @Test
    void blackoutAutoDisconnectsNonCriticalsAndDepletesBatteryToTotalShutdown() throws Exception {
        SmartHome home = new SmartHome(
                new SolarPanel("SOL-1", "Solar", 4.0, 0.85),
                new BatteryBank("BAT-1", "Battery", 2.0, 20.0, 3.0, 2.0, 40.0, 0.95),
                new GridConnection(8.0, 2.0));

        CriticalAppliance fridge = new CriticalAppliance("C-FRIDGE", "Fridge", 0.38);
        fridge.turnOn();
        NonCriticalAppliance ac = new NonCriticalAppliance("N-AC", "AC", 1.50);
        ac.turnOn();
        home.addAppliance(fridge);
        home.addAppliance(ac);

        // Advance to night (18:00) so solar = 0 and battery is charged to 100% (2.0 kWh)
        for (int i = 0; i < 12; i++) {
            home.simulateHour();
        }
        assertEquals(18, home.getCurrentHour());

        home.triggerBlackout(true);
        assertTrue(home.isBlackoutMode());
        assertFalse(ac.isActive());
        assertTrue(ac.isAutoDisconnected());
        assertTrue(fridge.isActive());

        // Step hours until battery is depleted (5 * 0.38 / 0.95 = 2.0 kWh) and BatteryDepletedException is thrown
        assertThrows(BatteryDepletedException.class, () -> {
            for (int i = 0; i < 8; i++) {
                home.simulateHour();
            }
        });
        assertEquals(SmartHome.STATUS_TOTAL_SHUTDOWN, home.getStatus());
        assertFalse(fridge.isActive());

        // Recovery leaves auto-shed appliances OFF for safety
        home.triggerBlackout(false);
        assertFalse(home.isBlackoutMode());
        assertFalse(ac.isActive());
    }

    @Test
    void homeFileManagerSavesLoadsPreservingTypesAndExportsReport(@TempDir Path tempDir) throws Exception {
        SmartHome home = SmartHome.createDefaultHome();
        home.updateSettings(5.0, 0.90, 10.0, 30.0, 3.5, 2.5, 9.0, 2.50, 0.45);
        home.simulateHour();
        home.simulateHour();

        File saveFile = tempDir.resolve("session.shem").toFile();
        HomeFileManager.saveState(home, saveFile);
        assertTrue(saveFile.exists() && saveFile.length() > 0);
        String savedText = Files.readString(saveFile.toPath());
        assertTrue(savedText.contains("APPLIANCE|CRITICAL|APP-REF|Refrigerator|0.18|true|false"));
        for (String line : savedText.split("\\R")) {
            if (line.startsWith("APPLIANCE|")) {
                assertEquals(7, line.split("\\|", -1).length);
            }
        }

        SmartHome loaded = HomeFileManager.loadState(saveFile);
        assertEquals(home.getCurrentHour(), loaded.getCurrentHour());
        assertEquals(home.getTotalSimulatedHours(), loaded.getTotalSimulatedHours());
        assertEquals(5.0, loaded.getSolarPanel().getMaxCapacityKw(), 1e-6);
        assertEquals(2.50, loaded.getGridConnection().getPricePerKwh(), 1e-6);
        assertEquals(home.getAppliances().size(), loaded.getAppliances().size());
        assertInstanceOf(CriticalAppliance.class, loaded.findApplianceById("APP-REF"));
        assertInstanceOf(NonCriticalAppliance.class, loaded.findApplianceById("APP-AC"));

        File reportFile = tempDir.resolve("sdg7-report.txt").toFile();
        HomeFileManager.exportSdgReport(loaded, reportFile);
        String reportText = Files.readString(reportFile.toPath());
        assertTrue(reportText.contains("UN SDG 7"));
        assertTrue(reportText.contains("2.50 EGP/kWh"));

        File badFile = tempDir.resolve("bad.shem").toFile();
        Files.writeString(badFile.toPath(), "INVALID-HEADER\nfoo=bar\n");
        assertThrows(IOException.class, () -> HomeFileManager.loadState(badFile));
    }

    @Test
    void defaultHomeDataFileExistsAndLoadsDefaultProfile() throws Exception {
        File defaultFile = new File("home_data.txt");
        assertTrue(defaultFile.isFile(), "Default home_data.txt should exist in project root.");

        SmartHome loaded = HomeFileManager.loadState(defaultFile);
        assertEquals(4.0, loaded.getSolarPanel().getMaxCapacityKw(), 1e-6);
        assertEquals(0.85, loaded.getSolarPanel().getEfficiency(), 1e-6);
        assertEquals(8.0, loaded.getBatteryBank().getCapacityKwh(), 1e-6);
        assertEquals(80.0, loaded.getBatteryBank().getChargePercentage(), 1e-6);
        assertEquals(40.0, loaded.getBatteryBank().getReservePercentage(), 1e-6);
        assertEquals(8.0, loaded.getGridConnection().getMaxMeterLoadKw(), 1e-6);
        assertEquals(2.0, loaded.getGridConnection().getPricePerKwh(), 1e-6);
        assertEquals(0.50, loaded.getCo2FactorKgPerKwh(), 1e-6);
        assertEquals(6, loaded.getCurrentHour());
        assertEquals(1, loaded.getDayNumber());
        assertEquals(0, loaded.getTotalSimulatedHours());
        assertEquals(Weather.SUNNY, loaded.getCurrentWeather());
        assertFalse(loaded.isBlackoutMode());

        assertEquals(8, loaded.getAppliances().size());
        assertInstanceOf(CriticalAppliance.class, loaded.findApplianceById("APP-REF"));
        assertTrue(loaded.findApplianceById("APP-REF").isActive());
        assertInstanceOf(CriticalAppliance.class, loaded.findApplianceById("APP-LGT"));
        assertTrue(loaded.findApplianceById("APP-LGT").isActive());
        assertInstanceOf(CriticalAppliance.class, loaded.findApplianceById("APP-WIF"));
        assertTrue(loaded.findApplianceById("APP-WIF").isActive());

        assertInstanceOf(NonCriticalAppliance.class, loaded.findApplianceById("APP-TV"));
        assertTrue(loaded.findApplianceById("APP-TV").isActive());
        assertInstanceOf(NonCriticalAppliance.class, loaded.findApplianceById("APP-AC"));
        assertTrue(loaded.findApplianceById("APP-AC").isActive());

        assertInstanceOf(NonCriticalAppliance.class, loaded.findApplianceById("APP-WH"));
        assertFalse(loaded.findApplianceById("APP-WH").isActive());
        assertInstanceOf(NonCriticalAppliance.class, loaded.findApplianceById("APP-WM"));
        assertFalse(loaded.findApplianceById("APP-WM").isActive());
        assertInstanceOf(NonCriticalAppliance.class, loaded.findApplianceById("APP-MW"));
        assertFalse(loaded.findApplianceById("APP-MW").isActive());
    }
}
