package com.smarthome.model;

import com.smarthome.exceptions.BatteryDepletedException;
import com.smarthome.exceptions.OverloadException;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.Locale;

// composition: SmartHome owns SolarPanel, BatteryBank, GridConnection, and appliances
public class SmartHome {

    public static final String STATUS_NORMAL = "NORMAL";
    public static final String STATUS_BATTERY_FULL_STANDBY = "BATTERY_FULL_STANDBY";
    public static final String STATUS_BATTERY_RESERVE_PROTECTED = "BATTERY_RESERVE_PROTECTED";
    public static final String STATUS_EMERGENCY_GRID_RECHARGE = "EMERGENCY_GRID_RECHARGE";
    public static final String STATUS_BLACKOUT_ACTIVE = "BLACKOUT_ACTIVE";
    public static final String STATUS_LOAD_SHEDDING = "LOAD_SHEDDING";
    public static final String STATUS_TOTAL_SHUTDOWN = "TOTAL_SHUTDOWN";

    private static final double EPSILON = 1e-9;
    private static final double MAX_POWER_LIMIT_KW = 1000.0;

    public static class LogEntry {
        public static final String INFO = "INFO";
        public static final String SUCCESS = "SUCCESS";
        public static final String WARNING = "WARNING";
        public static final String ERROR = "ERROR";

        private final String timestamp;
        private final String severity;
        private final String title;
        private final String message;

        public LogEntry(String timestamp, String severity, String title, String message) {
            this.timestamp = timestamp;
            this.severity = severity;
            this.title = title;
            this.message = message;
        }

        public String getTimestamp() { return timestamp; }
        public String getSeverity() { return severity; }
        public String getTitle() { return title; }
        public String getMessage() { return message; }
    }

    private static final class FlowResult {
        double solarToHome;
        double solarToBattery;
        double batteryToHome;
        double gridToHome;
        double gridToBattery;
        double curtailedSolar;
        double overloadExcess;
        String status;
    }

    private final SolarPanel solarPanel;
    private final BatteryBank batteryBank;
    private final GridConnection gridConnection;
    // polymorphism: single ArrayList holds Critical and NonCritical appliances
    private final ArrayList<Appliance> appliances;
    private final ArrayList<HourlySnapshot> hourlyHistory;
    private final ArrayList<LogEntry> eventLog;

    private int currentHour = 6;
    private int dayNumber = 1;
    private int totalSimulatedHours = 0;
    private String currentWeather = Weather.SUNNY;
    private boolean blackoutMode = false;
    private String status = STATUS_NORMAL;
    private double co2FactorKgPerKwh = 0.50;

    private double totalSolarProducedKwh;
    private double totalSolarToHomeKwh;
    private double totalSolarToBatteryKwh;
    private double totalBatteryToHomeKwh;
    private double totalGridToHomeKwh;
    private double totalGridToBatteryKwh;
    private double totalCurtailedSolarKwh;

    public SmartHome() {
        this(new SolarPanel(), new BatteryBank(), new GridConnection());
        populateDefaultAppliances();
    }

    public SmartHome(SolarPanel solarPanel, BatteryBank batteryBank, GridConnection gridConnection) {
        if (solarPanel == null || batteryBank == null || gridConnection == null) {
            throw new IllegalArgumentException("SolarPanel, BatteryBank, and GridConnection must not be null.");
        }
        this.solarPanel = solarPanel;
        this.batteryBank = batteryBank;
        this.gridConnection = gridConnection;
        this.appliances = new ArrayList<Appliance>();
        this.hourlyHistory = new ArrayList<HourlySnapshot>();
        this.eventLog = new ArrayList<LogEntry>();
        this.blackoutMode = !gridConnection.isAvailable();
        this.status = this.blackoutMode ? STATUS_BLACKOUT_ACTIVE : STATUS_NORMAL;
    }

    public static SmartHome createDefaultHome() {
        return new SmartHome();
    }

    private void populateDefaultAppliances() {
        addOn(new CriticalAppliance("APP-REF", "Refrigerator", 0.18));
        addOn(new CriticalAppliance("APP-LGT", "Lighting", 0.15));
        addOn(new CriticalAppliance("APP-WIF", "Wi-Fi Router", 0.02));
        addOn(new NonCriticalAppliance("APP-TV", "Television", 0.10));
        addOn(new NonCriticalAppliance("APP-AC", "Air Conditioner", 1.50));
        this.appliances.add(new NonCriticalAppliance("APP-WH", "Water Heater", 2.00));
        this.appliances.add(new NonCriticalAppliance("APP-WM", "Washing Machine", 0.50));
        this.appliances.add(new NonCriticalAppliance("APP-MW", "Microwave", 1.20));
    }

    private void addOn(Appliance a) {
        a.turnOn();
        this.appliances.add(a);
    }

    public void addAppliance(Appliance a) {
        if (a == null) {
            throw new IllegalArgumentException("Appliance must not be null.");
        }
        if (findApplianceById(a.getId()) != null) {
            throw new IllegalArgumentException("Duplicate appliance ID: " + a.getId());
        }
        appliances.add(a);
    }

    public boolean removeAppliance(String id) {
        int idx = findApplianceIndex(id);
        if (idx < 0) {
            return false;
        }
        Appliance removed = appliances.remove(idx);
        logEvent(LogEntry.INFO, "Appliance Removed", "Removed " + removed.getName() + " (" + removed.getId() + ").");
        return true;
    }

    public Appliance findApplianceById(String id) {
        int idx = findApplianceIndex(id);
        return idx >= 0 ? appliances.get(idx) : null;
    }

    public void toggleAppliance(String id, boolean on) throws OverloadException {
        Appliance app = findApplianceById(id);
        if (app == null) {
            throw new IllegalArgumentException("Appliance not found: " + id);
        }
        if (!on) {
            app.turnOff();
            app.setAutoDisconnected(false);
            logEvent(LogEntry.INFO, "Appliance Turned Off",
                    String.format(Locale.US, "%s (%.2f kW) turned OFF.", app.getName(), app.getRatedPowerKw()));
            return;
        }
        if (app.isActive()) {
            app.setAutoDisconnected(false);
            return;
        }
        validateInstantCapacity(getTotalLoadKw() + app.getRatedPowerKw(), app.getName());
        app.turnOn();
        app.setAutoDisconnected(false);
        logEvent(LogEntry.INFO, "Appliance Turned On",
                String.format(Locale.US, "%s (%.2f kW) turned ON. Total load: %.2f kW.",
                        app.getName(), app.getRatedPowerKw(), getTotalLoadKw()));
    }

    public Appliance updateAppliance(String id, String newName, double newPowerKw, boolean critical)
            throws OverloadException {
        if (newName == null || newName.trim().length() == 0) {
            throw new IllegalArgumentException("Appliance name must not be empty.");
        }
        if (!(newPowerKw > 0.0 && newPowerKw <= MAX_POWER_LIMIT_KW)) {
            throw new IllegalArgumentException("Rated power must be > 0, got: " + newPowerKw);
        }
        int idx = findApplianceIndex(id);
        if (idx < 0) {
            throw new IllegalArgumentException("Appliance not found: " + id);
        }
        Appliance existing = appliances.get(idx);
        if (existing.isActive()) {
            double candidate = Math.max(0.0, getTotalLoadKw() - existing.getRatedPowerKw() + newPowerKw);
            validateInstantCapacity(candidate, newName.trim());
        }

        Appliance result;
        if (existing.isCritical() != critical) {
            result = critical
                    ? new CriticalAppliance(existing.getId(), newName.trim(), newPowerKw)
                    : new NonCriticalAppliance(existing.getId(), newName.trim(), newPowerKw);
            if (existing.isActive()) {
                result.turnOn();
            }
            result.setAutoDisconnected(existing.isAutoDisconnected());
            if (existing.getDateAdded() != null) {
                result.setDateAdded(new Date(existing.getDateAdded().getTime()));
            }
            appliances.set(idx, result);
        } else {
            existing.setName(newName.trim());
            existing.setRatedPowerKw(newPowerKw);
            result = existing;
        }
        logEvent(LogEntry.INFO, "Appliance Updated",
                String.format(Locale.US, "Updated %s (%s): %.2f kW, %s.",
                        result.getName(), result.getId(), result.getRatedPowerKw(),
                        result.isCritical() ? "Critical" : "Non-Critical"));
        return result;
    }

    public Appliance cloneAppliance(String id) throws CloneNotSupportedException {
        Appliance original = findApplianceById(id);
        if (original == null) {
            throw new IllegalArgumentException("Appliance not found: " + id);
        }
        Appliance cloned = (Appliance) original.clone();
        int suffix = 1;
        while (findApplianceById(original.getId() + "-COPY-" + suffix) != null) {
            suffix++;
        }
        cloned.setId(original.getId() + "-COPY-" + suffix);
        cloned.setName(suffix == 1 ? original.getName() + " (Copy)" : original.getName() + " (Copy " + suffix + ")");
        cloned.turnOff();
        cloned.setAutoDisconnected(false);
        appliances.add(cloned);
        logEvent(LogEntry.INFO, "Appliance Cloned",
                String.format(Locale.US, "Cloned %s -> %s (%s, %.2f kW, OFF).",
                        original.getId(), cloned.getId(), cloned.getName(), cloned.getRatedPowerKw()));
        return cloned;
    }

    // sort with Comparable and turn off heaviest non-critical
    public Appliance applyEcoMode() {
        ArrayList<Appliance> candidates = new ArrayList<Appliance>();
        for (Appliance a : appliances) {
            if (a.isActive() && !a.isCritical()) {
                candidates.add(a);
            }
        }
        if (candidates.size() == 0) {
            logEvent(LogEntry.INFO, "Smart Eco Mode", "No active non-critical appliances to shed.");
            return null;
        }
        Collections.sort(candidates);
        Appliance heaviest = candidates.get(candidates.size() - 1);
        heaviest.turnOff();
        heaviest.setAutoDisconnected(true);
        logEvent(LogEntry.SUCCESS, "Smart Eco Mode",
                String.format(Locale.US, "Turned OFF heaviest non-critical appliance: %s (%.2f kW).",
                        heaviest.getName(), heaviest.getRatedPowerKw()));
        return heaviest;
    }

    // auto-disconnect non-critical loads and unlock battery reserve
    public void triggerBlackout(boolean active) {
        if (active) {
            this.blackoutMode = true;
            this.gridConnection.setAvailable(false);
            this.gridConnection.resetCurrentImport();

            ArrayList<String> autoShed = new ArrayList<String>();
            for (Appliance a : appliances) {
                if (!a.isCritical() && a.isActive()) {
                    a.turnOff();
                    a.setAutoDisconnected(true);
                    autoShed.add(a.getName());
                }
            }
            logEvent(LogEntry.WARNING, "Grid Blackout Triggered", autoShed.size() == 0
                    ? "Utility grid disconnected. Switching to solar & emergency battery backup."
                    : "Utility grid disconnected. Auto-shed non-criticals: " + joinNames(autoShed) + ".");

            double solarKw = solarPanel.previewPowerKw(currentHour, currentWeather);
            double offGridCap = solarKw + batteryBank.getDeliverableKwh(true);
            if (getTotalLoadKw() > offGridCap + EPSILON) {
                ArrayList<String> shedExtra = shedExcessLoads(offGridCap);
                this.status = offGridCap <= EPSILON ? STATUS_TOTAL_SHUTDOWN
                        : (shedExtra.size() > 0 ? STATUS_LOAD_SHEDDING : STATUS_BLACKOUT_ACTIVE);
            } else {
                this.status = STATUS_BLACKOUT_ACTIVE;
            }
        } else {
            this.blackoutMode = false;
            this.gridConnection.setAvailable(true);
            this.status = STATUS_NORMAL;
            logEvent(LogEntry.SUCCESS, "Grid Power Restored",
                    "Utility grid restored. Previously auto-shed appliances remain OFF for safety.");
        }
    }

    public HourlySnapshot previewCurrentFlowSnapshot() {
        boolean gridOnline = !blackoutMode && gridConnection.isAvailable();
        double homeLoadKw = getTotalLoadKw();
        double solarKw = solarPanel.previewPowerKw(currentHour, currentWeather);
        FlowResult f = calculateFlow(homeLoadKw, solarKw, gridOnline);
        String previewStatus = f.status;
        if (!gridOnline && (STATUS_TOTAL_SHUTDOWN.equals(status) || STATUS_LOAD_SHEDDING.equals(status))) {
            previewStatus = status;
        }
        return buildSnapshot(currentHour, dayNumber, previewStatus, homeLoadKw, solarKw, f, new ArrayList<String>());
    }

    public HourlySnapshot simulateHour() throws OverloadException, BatteryDepletedException {
        boolean gridOnline = !blackoutMode && gridConnection.isAvailable();
        double solarKw = solarPanel.generatePowerKw(currentHour, currentWeather);
        double emergencyBat = batteryBank.getDeliverableKwh(true);

        if (!gridOnline && solarKw <= EPSILON && emergencyBat <= EPSILON) {
            ArrayList<String> shutDown = new ArrayList<String>();
            for (Appliance a : appliances) {
                if (a.isActive()) {
                    a.turnOff();
                    a.setAutoDisconnected(true);
                    shutDown.add(a.getName());
                }
            }
            batteryBank.markIdle(true);
            gridConnection.resetCurrentImport();
            this.status = STATUS_TOTAL_SHUTDOWN;
            String msg = "Total Shutdown: Grid offline, zero solar, and battery depleted.";
            HourlySnapshot snap = new HourlySnapshot(currentHour, dayNumber, currentWeather, true,
                    STATUS_TOTAL_SHUTDOWN, msg, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
                    batteryBank.getChargePercentage(), shutDown);
            hourlyHistory.add(snap);
            logEvent(LogEntry.ERROR, "Total Shutdown — Battery Depleted", msg);
            advanceClock();
            throw new BatteryDepletedException(msg);
        }

        ArrayList<String> shedNames = new ArrayList<String>();
        if (!gridOnline) {
            double offGridCap = solarKw + emergencyBat;
            if (getTotalLoadKw() > offGridCap + EPSILON) {
                shedNames = shedExcessLoads(offGridCap);
            }
        }

        double homeLoadKw = getTotalLoadKw();
        FlowResult f = calculateFlow(homeLoadKw, solarKw, gridOnline);

        if (gridOnline && f.overloadExcess > EPSILON) {
            logEvent(LogEntry.ERROR, "Grid Meter Overload", String.format(Locale.US,
                    "Grid demand exceeds %.2f kW meter limit by %.2f kW.",
                    gridConnection.getMaxMeterLoadKw(), f.overloadExcess));
            gridConnection.drawPower(f.gridToHome + f.overloadExcess);
        }

        double actualSolarToBat = f.solarToBattery > EPSILON ? batteryBank.charge(f.solarToBattery) : 0.0;
        double actualGridToBat = (f.solarToBattery <= EPSILON && f.gridToBattery > EPSILON)
                ? batteryBank.charge(f.gridToBattery) : 0.0;
        double actualBatToHome = (f.solarToBattery <= EPSILON && f.gridToBattery <= EPSILON && f.batteryToHome > EPSILON)
                ? batteryBank.discharge(f.batteryToHome, !gridOnline) : 0.0;
        if (actualSolarToBat <= EPSILON && actualGridToBat <= EPSILON && actualBatToHome <= EPSILON) {
            batteryBank.markIdle(!gridOnline);
        }

        double totalGridImport = f.gridToHome + actualGridToBat;
        if (gridOnline && totalGridImport > EPSILON) {
            gridConnection.drawPower(totalGridImport);
        } else {
            gridConnection.resetCurrentImport();
        }

        f.solarToBattery = actualSolarToBat;
        f.gridToBattery = actualGridToBat;
        f.batteryToHome = actualBatToHome;
        f.curtailedSolar = Math.max(0.0, solarKw - f.solarToHome - actualSolarToBat);

        totalSolarProducedKwh += solarKw;
        totalSolarToHomeKwh += f.solarToHome;
        totalSolarToBatteryKwh += actualSolarToBat;
        totalBatteryToHomeKwh += actualBatToHome;
        totalGridToHomeKwh += f.gridToHome;
        totalGridToBatteryKwh += actualGridToBat;
        totalCurtailedSolarKwh += f.curtailedSolar;

        String finalStatus = shedNames.size() > 0 ? STATUS_LOAD_SHEDDING : f.status;
        this.status = finalStatus;
        HourlySnapshot snap = buildSnapshot(currentHour, dayNumber, finalStatus, homeLoadKw, solarKw, f, shedNames);
        hourlyHistory.add(snap);

        if (actualGridToBat > EPSILON) {
            logEvent(LogEntry.INFO, "Emergency Grid Recharge", String.format(Locale.US,
                    "Recharged battery with %.2f kWh from grid to restore reserve.", actualGridToBat));
        } else if (STATUS_BATTERY_FULL_STANDBY.equals(finalStatus) && f.curtailedSolar > 0.05) {
            logEvent(LogEntry.INFO, "Battery Full / Standby", String.format(Locale.US,
                    "Battery is 100%% full; %.2f kWh solar curtailed.", f.curtailedSolar));
        }
        advanceClock();
        return snap;
    }

    // shared flow logic used by live preview and simulateHour
    private FlowResult calculateFlow(double homeLoadKw, double solarKw, boolean gridOnline) {
        FlowResult r = new FlowResult();
        double capKwh = batteryBank.getCapacityKwh();
        double chargeKwh = batteryBank.getCurrentChargeKwh();
        double socPct = batteryBank.getChargePercentage();
        double reservePct = batteryBank.getReservePercentage();
        double headroom = batteryBank.getChargeHeadroomKwh();

        if (!gridOnline) {
            // blackout: solar first, then emergency battery down to 0%
            r.solarToHome = Math.min(homeLoadKw, solarKw);
            double remDemand = Math.max(0.0, homeLoadKw - r.solarToHome);
            double emergencyBat = batteryBank.getDeliverableKwh(true);
            r.batteryToHome = Math.min(remDemand, emergencyBat);

            double solarRem = Math.max(0.0, solarKw - r.solarToHome);
            if (r.batteryToHome <= EPSILON && solarRem > EPSILON) {
                r.solarToBattery = Math.min(solarRem, headroom);
            }
            r.curtailedSolar = Math.max(0.0, solarRem - r.solarToBattery);
            r.overloadExcess = Math.max(0.0, homeLoadKw - r.solarToHome - r.batteryToHome);
            r.status = (solarKw <= EPSILON && emergencyBat <= EPSILON) ? STATUS_TOTAL_SHUTDOWN : STATUS_BLACKOUT_ACTIVE;
        } else if (solarKw > EPSILON) {
            // daytime: solar to home, surplus to battery, grid fills deficit
            r.solarToHome = Math.min(homeLoadKw, solarKw);
            double solarRem = Math.max(0.0, solarKw - r.solarToHome);
            r.solarToBattery = Math.min(solarRem, headroom);
            r.curtailedSolar = Math.max(0.0, solarRem - r.solarToBattery);

            double deficit = Math.max(0.0, homeLoadKw - r.solarToHome);
            double maxGrid = gridConnection.getMaxMeterLoadKw();
            r.gridToHome = Math.min(deficit, maxGrid);
            r.overloadExcess = Math.max(0.0, deficit - r.gridToHome);

            double projectedCharge = chargeKwh + r.solarToBattery * batteryBank.getEfficiency();
            r.status = (r.curtailedSolar > EPSILON && projectedCharge >= capKwh - 1e-6)
                    ? STATUS_BATTERY_FULL_STANDBY : STATUS_NORMAL;
        } else {
            // nighttime: battery above reserve, grid recharges if below reserve
            double maxGrid = gridConnection.getMaxMeterLoadKw();
            if (socPct > reservePct + EPSILON) {
                r.batteryToHome = Math.min(homeLoadKw, batteryBank.getDeliverableKwh(false));
                double deficit = Math.max(0.0, homeLoadKw - r.batteryToHome);
                r.gridToHome = Math.min(deficit, maxGrid);
                r.overloadExcess = Math.max(0.0, deficit - r.gridToHome);

                double projectedCharge = chargeKwh - (r.batteryToHome / batteryBank.getEfficiency());
                r.status = (deficit > EPSILON && projectedCharge <= batteryBank.getReserveFloorKwh() + 1e-6)
                        ? STATUS_BATTERY_RESERVE_PROTECTED : STATUS_NORMAL;
            } else {
                r.gridToHome = Math.min(homeLoadKw, maxGrid);
                r.overloadExcess = Math.max(0.0, homeLoadKw - r.gridToHome);
                if (socPct < reservePct - EPSILON && r.overloadExcess <= EPSILON) {
                    double meterHeadroom = Math.max(0.0, maxGrid - r.gridToHome);
                    r.gridToBattery = Math.min(batteryBank.getNeededToReserveKwh(),
                            Math.min(headroom, meterHeadroom));
                }
                r.status = r.gridToBattery > EPSILON ? STATUS_EMERGENCY_GRID_RECHARGE : STATUS_BATTERY_RESERVE_PROTECTED;
            }
        }
        return r;
    }

    private void validateInstantCapacity(double candidateLoadKw, String appName) throws OverloadException {
        boolean gridOnline = !blackoutMode && gridConnection.isAvailable();
        double solarKw = solarPanel.previewPowerKw(currentHour, currentWeather);
        FlowResult f = calculateFlow(candidateLoadKw, solarKw, gridOnline);
        if (f.overloadExcess > EPSILON) {
            String msg = String.format(Locale.US,
                    "Cannot enable %s: total load %.2f kW exceeds capacity by %.2f kW.",
                    appName, candidateLoadKw, f.overloadExcess);
            logEvent(LogEntry.ERROR, "Overload Prevented", msg);
            throw new OverloadException(msg, f.overloadExcess);
        }
    }

    private ArrayList<String> shedExcessLoads(double offGridLimitKw) {
        ArrayList<String> shedNames = new ArrayList<String>();
        while (getTotalLoadKw() > offGridLimitKw + EPSILON) {
            ArrayList<Appliance> nonCrit = new ArrayList<Appliance>();
            ArrayList<Appliance> allActive = new ArrayList<Appliance>();
            for (Appliance a : appliances) {
                if (a.isActive()) {
                    allActive.add(a);
                    if (!a.isCritical()) {
                        nonCrit.add(a);
                    }
                }
            }
            if (allActive.size() == 0) {
                break;
            }
            ArrayList<Appliance> pool = nonCrit.size() > 0 ? nonCrit : allActive;
            Collections.sort(pool);
            Appliance heaviest = pool.get(pool.size() - 1);
            heaviest.turnOff();
            heaviest.setAutoDisconnected(true);
            shedNames.add(heaviest.getName());
            logEvent(LogEntry.WARNING, "Automatic Load Shedding", String.format(Locale.US,
                    "Shed %s (%.2f kW) to stay within %.2f kW off-grid supply.",
                    heaviest.getName(), heaviest.getRatedPowerKw(), offGridLimitKw));
        }
        return shedNames;
    }

    private HourlySnapshot buildSnapshot(int hour, int day, String st, double homeLoadKw, double solarKw,
                                         FlowResult f, ArrayList<String> shedNames) {
        String msg = String.format(Locale.US,
                "Solar %.2f kW  |  Battery %.2f kW  |  Grid %.2f kW  |  Home %.2f kW",
                f.solarToHome + f.solarToBattery, f.batteryToHome, f.gridToHome + f.gridToBattery, homeLoadKw);
        if (shedNames.size() > 0) {
            msg += "  |  Shed: " + joinNames(shedNames);
        }
        return new HourlySnapshot(hour, day, currentWeather, blackoutMode, st, msg,
                homeLoadKw, solarKw, f.solarToHome, f.solarToBattery, f.batteryToHome,
                f.gridToHome, f.gridToBattery, f.curtailedSolar, batteryBank.getChargePercentage(), shedNames);
    }

    private void advanceClock() {
        currentHour = (currentHour + 1) % 24;
        if (currentHour == 0) {
            dayNumber++;
        }
        totalSimulatedHours++;
    }

    private int findApplianceIndex(String id) {
        if (id == null || id.trim().length() == 0) {
            return -1;
        }
        String trimmed = id.trim();
        for (int i = 0; i < appliances.size(); i++) {
            if (appliances.get(i).getId().equals(trimmed)) {
                return i;
            }
        }
        return -1;
    }

    private static String joinNames(ArrayList<String> names) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < names.size(); i++) {
            if (i > 0) {
                sb.append(", ");
            }
            sb.append(names.get(i));
        }
        return sb.toString();
    }

    private void logEvent(String severity, String title, String message) {
        String ts = String.format(Locale.US, "Day %d %02d:00", dayNumber, currentHour);
        eventLog.add(new LogEntry(ts, severity, title, message));
    }

    public void updateSettings(double solarCap, double solarEff,
                               double batCap, double batReserve, double batMaxOut, double batMaxChg,
                               double gridMaxLoad, double flatPricePerKwh, double co2Factor) {
        if (!(co2Factor > 0.0 && co2Factor <= 5.0)) {
            throw new IllegalArgumentException("CO2 emission factor must be in (0, 5.0] kg/kWh.");
        }
        SolarPanel checkSolar = new SolarPanel(solarPanel.getId(), solarPanel.getName(), solarCap, solarEff);
        BatteryBank checkBat = new BatteryBank(batteryBank.getId(), batteryBank.getName(), batCap,
                batteryBank.getChargePercentage(), batMaxOut, batMaxChg, batReserve, batteryBank.getEfficiency());
        GridConnection checkGrid = new GridConnection(gridMaxLoad, flatPricePerKwh);

        solarPanel.setMaxCapacityKw(checkSolar.getMaxCapacityKw());
        solarPanel.setEfficiency(checkSolar.getEfficiency());
        batteryBank.setCapacityKwh(checkBat.getCapacityKwh());
        batteryBank.setReservePercentage(checkBat.getReservePercentage());
        batteryBank.setMaxOutputKw(checkBat.getMaxOutputKw());
        batteryBank.setMaxChargeRateKw(checkBat.getMaxChargeRateKw());
        gridConnection.setMaxMeterLoadKw(checkGrid.getMaxMeterLoadKw());
        gridConnection.setPricePerKwh(checkGrid.getPricePerKwh());
        this.co2FactorKgPerKwh = co2Factor;

        logEvent(LogEntry.INFO, "Settings Updated", String.format(Locale.US,
                "Updated Solar %.1f kWp, Battery %.1f kWh (Reserve %.0f%%), Grid %.1f kW @ %.2f EGP/kWh.",
                solarCap, batCap, batReserve, gridMaxLoad, flatPricePerKwh));
    }

    public void reset() {
        currentHour = 6;
        dayNumber = 1;
        totalSimulatedHours = 0;
        currentWeather = Weather.SUNNY;
        blackoutMode = false;
        status = STATUS_NORMAL;
        totalSolarProducedKwh = 0.0;
        totalSolarToHomeKwh = 0.0;
        totalSolarToBatteryKwh = 0.0;
        totalBatteryToHomeKwh = 0.0;
        totalGridToHomeKwh = 0.0;
        totalGridToBatteryKwh = 0.0;
        totalCurtailedSolarKwh = 0.0;

        solarPanel.turnOn();
        batteryBank.turnOn();
        batteryBank.resetToChargePercent(80.0);
        gridConnection.setAvailable(true);
        gridConnection.resetCurrentImport();
        gridConnection.setTotalGridUsedKwh(0.0);

        hourlyHistory.clear();
        eventLog.clear();
        appliances.clear();
        populateDefaultAppliances();
        logEvent(LogEntry.INFO, "Simulation Reset", "System restored to Day 1, 06:00, 80% battery SOC.");
    }

    public void restoreLoadedState(int currentHour, int dayNumber, int totalSimulatedHours,
                                   String currentWeather, boolean blackoutMode, double co2Factor,
                                   double solarProduced, double solarToHome, double solarToBattery,
                                   double batteryToHome, double gridToHome, double gridToBattery,
                                   double curtailedSolar) {
        if (currentHour < 0 || currentHour > 23) {
            throw new IllegalArgumentException("Hour must be in [0, 23].");
        }
        if (dayNumber < 1 || totalSimulatedHours < 0) {
            throw new IllegalArgumentException("Invalid dayNumber or totalSimulatedHours.");
        }
        if (!Weather.isValid(currentWeather)) {
            throw new IllegalArgumentException("Invalid weather: " + currentWeather);
        }
        this.currentHour = currentHour;
        this.dayNumber = dayNumber;
        this.totalSimulatedHours = totalSimulatedHours;
        this.currentWeather = currentWeather;
        this.blackoutMode = blackoutMode;
        this.gridConnection.setAvailable(!blackoutMode);
        this.status = blackoutMode ? STATUS_BLACKOUT_ACTIVE : STATUS_NORMAL;
        this.co2FactorKgPerKwh = co2Factor;
        this.totalSolarProducedKwh = solarProduced;
        this.totalSolarToHomeKwh = solarToHome;
        this.totalSolarToBatteryKwh = solarToBattery;
        this.totalBatteryToHomeKwh = batteryToHome;
        this.totalGridToHomeKwh = gridToHome;
        this.totalGridToBatteryKwh = gridToBattery;
        this.totalCurtailedSolarKwh = curtailedSolar;
    }

    public double getTotalLoadKw() {
        double sum = 0.0;
        for (Appliance a : appliances) {
            sum += a.consumePowerKw();
        }
        return sum;
    }

    public double getCleanEnergyDeliveredKwh() { return totalSolarToHomeKwh + totalBatteryToHomeKwh; }
    public double getTotalHomeEnergyDeliveredKwh() { return getCleanEnergyDeliveredKwh() + totalGridToHomeKwh; }

    public double getCleanEnergyPercentage() {
        double total = getTotalHomeEnergyDeliveredKwh();
        return total <= EPSILON ? 0.0 : (getCleanEnergyDeliveredKwh() / total) * 100.0;
    }

    public double getTotalGridImportedKwh() { return totalGridToHomeKwh + totalGridToBatteryKwh; }
    public double getGridImportCostEgp() { return getTotalGridImportedKwh() * gridConnection.getPricePerKwh(); }
    public double getBillBeforeSolarEgp() { return getTotalHomeEnergyDeliveredKwh() * gridConnection.getPricePerKwh(); }
    public double getTotalCostSavedEgp() { return getCleanEnergyDeliveredKwh() * gridConnection.getPricePerKwh(); }

    public double getProjectedMonthlySavingsEgp() {
        return totalSimulatedHours <= 0 ? 0.0 : (getTotalCostSavedEgp() / totalSimulatedHours) * 24.0 * 30.0;
    }

    public double getCo2PreventedKg() { return getCleanEnergyDeliveredKwh() * co2FactorKgPerKwh; }

    public SolarPanel getSolarPanel() { return solarPanel; }
    public BatteryBank getBatteryBank() { return batteryBank; }
    public GridConnection getGridConnection() { return gridConnection; }
    public ArrayList<Appliance> getAppliances() { return new ArrayList<Appliance>(appliances); }
    public ArrayList<HourlySnapshot> getHourlyHistory() { return new ArrayList<HourlySnapshot>(hourlyHistory); }
    public ArrayList<LogEntry> getEventLog() { return new ArrayList<LogEntry>(eventLog); }
    public int getCurrentHour() { return currentHour; }
    public int getDayNumber() { return dayNumber; }
    public int getTotalSimulatedHours() { return totalSimulatedHours; }
    public String getCurrentWeather() { return currentWeather; }
    public void setCurrentWeather(String w) {
        if (!Weather.isValid(w)) {
            throw new IllegalArgumentException("Invalid weather: " + w);
        }
        this.currentWeather = w;
    }
    public boolean isBlackoutMode() { return blackoutMode; }
    public String getStatus() { return status; }
    public double getCo2FactorKgPerKwh() { return co2FactorKgPerKwh; }
    public void setReservePercentage(double pct) { batteryBank.setReservePercentage(pct); }
    public double getTotalSolarProducedKwh() { return totalSolarProducedKwh; }
    public double getTotalSolarToHomeKwh() { return totalSolarToHomeKwh; }
    public double getTotalSolarToBatteryKwh() { return totalSolarToBatteryKwh; }
    public double getTotalBatteryToHomeKwh() { return totalBatteryToHomeKwh; }
    public double getTotalGridToHomeKwh() { return totalGridToHomeKwh; }
    public double getTotalGridToBatteryKwh() { return totalGridToBatteryKwh; }
    public double getTotalCurtailedSolarKwh() { return totalCurtailedSolarKwh; }
}
