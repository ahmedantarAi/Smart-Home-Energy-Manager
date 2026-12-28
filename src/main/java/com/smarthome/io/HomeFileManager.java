package com.smarthome.io;

import com.smarthome.model.Appliance;
import com.smarthome.model.BatteryBank;
import com.smarthome.model.CriticalAppliance;
import com.smarthome.model.GridConnection;
import com.smarthome.model.NonCriticalAppliance;
import com.smarthome.model.SmartHome;
import com.smarthome.model.SolarPanel;

import java.io.File;
import java.io.IOException;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Scanner;

public final class HomeFileManager {

    public static final String HEADER = "# SMART-HOME-SAVE-V1";

    private HomeFileManager() {
    }

    public static void saveState(SmartHome home, File file) throws IOException {
        if (home == null || file == null) {
            throw new IllegalArgumentException("SmartHome and destination file must not be null.");
        }
        Path targetPath = file.toPath().toAbsolutePath().normalize();
        Path parentDir = targetPath.getParent();
        if (parentDir != null && !Files.exists(parentDir)) {
            Files.createDirectories(parentDir);
        }

        SolarPanel solar = home.getSolarPanel();
        BatteryBank bat = home.getBatteryBank();
        GridConnection grid = home.getGridConnection();

        Path tempFile = Files.createTempFile(parentDir, "." + targetPath.getFileName() + "-", ".tmp");
        boolean moved = false;
        try {
            // Write to sibling temp file first, then atomically move into place
            try (PrintWriter out = new PrintWriter(
                    Files.newBufferedWriter(tempFile, StandardCharsets.UTF_8))) {
                out.println(HEADER);
                out.println("solarCap=" + solar.getMaxCapacityKw());
                out.println("solarEff=" + solar.getEfficiency());
                out.println("solarActive=" + solar.isActive());
                out.println("batCap=" + bat.getCapacityKwh());
                out.println("batCharge=" + bat.getCurrentChargeKwh());
                out.println("batReserve=" + bat.getReservePercentage());
                out.println("batMaxOut=" + bat.getMaxOutputKw());
                out.println("batMaxChg=" + bat.getMaxChargeRateKw());
                out.println("batEff=" + bat.getEfficiency());
                out.println("batActive=" + bat.isActive());
                out.println("gridMax=" + grid.getMaxMeterLoadKw());
                out.println("gridPrice=" + grid.getPricePerKwh());
                out.println("gridUsed=" + grid.getTotalGridUsedKwh());
                out.println("hour=" + home.getCurrentHour());
                out.println("day=" + home.getDayNumber());
                out.println("totalHours=" + home.getTotalSimulatedHours());
                out.println("weather=" + home.getCurrentWeather());
                out.println("blackout=" + home.isBlackoutMode());
                out.println("co2Factor=" + home.getCo2FactorKgPerKwh());
                out.println("totalSolarProduced=" + home.getTotalSolarProducedKwh());
                out.println("totalSolarToHome=" + home.getTotalSolarToHomeKwh());
                out.println("totalSolarToBat=" + home.getTotalSolarToBatteryKwh());
                out.println("totalBatToHome=" + home.getTotalBatteryToHomeKwh());
                out.println("totalGridToHome=" + home.getTotalGridToHomeKwh());
                out.println("totalGridToBat=" + home.getTotalGridToBatteryKwh());
                out.println("totalCurtailed=" + home.getTotalCurtailedSolarKwh());

                // save type tag so load restores exact CriticalAppliance or NonCriticalAppliance subclass
                for (Appliance a : home.getAppliances()) {
                    String type = a.isCritical() ? "CRITICAL" : "NON_CRITICAL";
                    String cleanName = a.getName().replace("|", " ").replace("\n", " ");
                    out.printf(Locale.US, "APPLIANCE|%s|%s|%s|%.2f|%b|%b%n",
                            type, a.getId(), cleanName, a.getRatedPowerKw(),
                            a.isActive(), a.isAutoDisconnected());
                }
                out.flush();
                if (out.checkError()) {
                    throw new IOException("Failed to write save file: " + file.getPath());
                }
            }

            try {
                Files.move(tempFile, targetPath,
                        StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } catch (AtomicMoveNotSupportedException ex) {
                Files.move(tempFile, targetPath, StandardCopyOption.REPLACE_EXISTING);
            }
            moved = true;
        } finally {
            if (!moved) {
                Files.deleteIfExists(tempFile);
            }
        }
    }

    public static SmartHome loadState(File file) throws IOException {
        if (file == null || !file.isFile()) {
            throw new IOException("Save file does not exist: " + (file == null ? "null" : file.getPath()));
        }

        ArrayList<String> keys = new ArrayList<String>();
        ArrayList<String> values = new ArrayList<String>();
        ArrayList<Appliance> loadedAppliances = new ArrayList<Appliance>();

        try (Scanner scanner = new Scanner(file, "UTF-8")) {
            // check header line before reading saved values
            if (!scanner.hasNextLine() || !HEADER.equals(scanner.nextLine().trim())) {
                throw new IOException("Invalid save file: missing '" + HEADER + "' header.");
            }
            while (scanner.hasNextLine()) {
                String line = scanner.nextLine().trim();
                if (line.length() == 0 || line.startsWith("#")) {
                    continue;
                }
                if (line.startsWith("APPLIANCE|")) {
                    loadedAppliances.add(parseAppliance(line));
                } else {
                    int eq = line.indexOf('=');
                    if (eq <= 0) {
                        throw new IOException("Malformed entry in save file: " + line);
                    }
                    keys.add(line.substring(0, eq).trim());
                    values.add(line.substring(eq + 1).trim());
                }
            }
        }

        try {
            SolarPanel solar = new SolarPanel("SOL-1", "Rooftop Solar Array",
                    reqDouble(keys, values, "solarCap"), reqDouble(keys, values, "solarEff"));
            if (!Boolean.parseBoolean(req(keys, values, "solarActive"))) {
                solar.turnOff();
            }

            BatteryBank bat = new BatteryBank("BAT-1", "LFP Home Battery",
                    reqDouble(keys, values, "batCap"), 0.0, reqDouble(keys, values, "batMaxOut"),
                    reqDouble(keys, values, "batMaxChg"), reqDouble(keys, values, "batReserve"),
                    reqDouble(keys, values, "batEff"));
            bat.setCurrentChargeKwh(reqDouble(keys, values, "batCharge"));
            if (!Boolean.parseBoolean(req(keys, values, "batActive"))) {
                bat.turnOff();
            }

            GridConnection grid = new GridConnection(
                    reqDouble(keys, values, "gridMax"), reqDouble(keys, values, "gridPrice"));
            grid.setTotalGridUsedKwh(reqDouble(keys, values, "gridUsed"));

            SmartHome home = new SmartHome(solar, bat, grid);
            home.restoreLoadedState(
                    reqInt(keys, values, "hour"), reqInt(keys, values, "day"), reqInt(keys, values, "totalHours"),
                    req(keys, values, "weather"), Boolean.parseBoolean(req(keys, values, "blackout")),
                    reqDouble(keys, values, "co2Factor"),
                    reqDouble(keys, values, "totalSolarProduced"), reqDouble(keys, values, "totalSolarToHome"),
                    reqDouble(keys, values, "totalSolarToBat"), reqDouble(keys, values, "totalBatToHome"),
                    reqDouble(keys, values, "totalGridToHome"), reqDouble(keys, values, "totalGridToBat"),
                    reqDouble(keys, values, "totalCurtailed"));

            for (Appliance a : loadedAppliances) {
                home.addAppliance(a);
            }
            return home;
        } catch (IllegalArgumentException ex) {
            throw new IOException("Corrupted save file data: " + ex.getMessage(), ex);
        }
    }

    public static void exportSdgReport(SmartHome home, File file) throws IOException {
        if (home == null || file == null) {
            throw new IllegalArgumentException("SmartHome and destination file must not be null.");
        }
        try (PrintWriter out = new PrintWriter(file, "UTF-8")) {
            out.println("============================================================");
            out.println("  SMART HOME ENERGY & SOLAR MANAGER — UN SDG 7 REPORT");
            out.println("============================================================");
            out.printf(Locale.US, "Simulation Time   : Day %d, %02d:00 (%d hours simulated)%n",
                    home.getDayNumber(), home.getCurrentHour(), home.getTotalSimulatedHours());
            out.printf(Locale.US, "Weather / Grid    : %s | %s (Flat Rate: %.2f EGP/kWh)%n",
                    home.getCurrentWeather(), home.isBlackoutMode() ? "BLACKOUT" : "Grid Online",
                    home.getGridConnection().getPricePerKwh());
            out.println();
            out.println("--- UN SDG 7 Clean Energy & Carbon Impact ---");
            out.printf(Locale.US, "Clean Energy Share    : %.1f%%%n", home.getCleanEnergyPercentage());
            out.printf(Locale.US, "Clean Energy Delivered: %.2f kWh (Solar %.2f + Battery %.2f)%n",
                    home.getCleanEnergyDeliveredKwh(), home.getTotalSolarToHomeKwh(), home.getTotalBatteryToHomeKwh());
            out.printf(Locale.US, "Total Home Demand Met : %.2f kWh%n", home.getTotalHomeEnergyDeliveredKwh());
            out.printf(Locale.US, "CO2 Emissions Avoided : %.2f kg (Factor: %.3f kg CO2/kWh)%n",
                    home.getCo2PreventedKg(), home.getCo2FactorKgPerKwh());
            out.println();
            out.println("--- Energy & Flat-Rate Financial Summary ---");
            out.printf(Locale.US, "Solar Produced        : %.2f kWh (Curtailed: %.2f kWh)%n",
                    home.getTotalSolarProducedKwh(), home.getTotalCurtailedSolarKwh());
            out.printf(Locale.US, "Grid Imported         : %.2f kWh (Home: %.2f + Recharge: %.2f)%n",
                    home.getTotalGridImportedKwh(), home.getTotalGridToHomeKwh(), home.getTotalGridToBatteryKwh());
            out.printf(Locale.US, "Bill Without Solar    : %.2f EGP%n", home.getBillBeforeSolarEgp());
            out.printf(Locale.US, "Actual Grid Cost      : %.2f EGP%n", home.getGridImportCostEgp());
            out.printf(Locale.US, "Total Cost Saved      : %.2f EGP (30-Day Est: %.0f EGP/mo)%n",
                    home.getTotalCostSavedEgp(), home.getProjectedMonthlySavingsEgp());
            out.printf(Locale.US, "Battery SOC           : %.1f%% (%.2f / %.2f kWh)%n",
                    home.getBatteryBank().getChargePercentage(),
                    home.getBatteryBank().getCurrentChargeKwh(), home.getBatteryBank().getCapacityKwh());
            if (out.checkError()) {
                throw new IOException("Failed to write SDG 7 report: " + file.getPath());
            }
        }
    }

    private static Appliance parseAppliance(String line) throws IOException {
        String[] parts = line.split("\\|", -1);
        if (parts.length != 7) {
            throw new IOException("Invalid APPLIANCE line: " + line);
        }
        String type = parts[1].trim();
        double kw = parseDouble(parts[4], "ratedPowerKw");
        Appliance app;
        if ("CRITICAL".equals(type)) {
            app = new CriticalAppliance(parts[2].trim(), parts[3].trim(), kw);
        } else if ("NON_CRITICAL".equals(type)) {
            app = new NonCriticalAppliance(parts[2].trim(), parts[3].trim(), kw);
        } else {
            throw new IOException("Unknown appliance type: " + type);
        }
        if (Boolean.parseBoolean(parts[5].trim())) {
            app.turnOn();
        }
        app.setAutoDisconnected(Boolean.parseBoolean(parts[6].trim()));
        return app;
    }

    private static String req(ArrayList<String> keys, ArrayList<String> values, String key) throws IOException {
        for (int i = keys.size() - 1; i >= 0; i--) {
            if (keys.get(i).equals(key)) {
                return values.get(i);
            }
        }
        throw new IOException("Missing required key in save file: " + key);
    }

    private static double reqDouble(ArrayList<String> keys, ArrayList<String> values, String key) throws IOException {
        return parseDouble(req(keys, values, key), key);
    }

    private static int reqInt(ArrayList<String> keys, ArrayList<String> values, String key) throws IOException {
        String raw = req(keys, values, key);
        try {
            return Integer.parseInt(raw);
        } catch (NumberFormatException ex) {
            throw new IOException("Invalid integer for '" + key + "': " + raw, ex);
        }
    }

    private static double parseDouble(String raw, String key) throws IOException {
        try {
            double v = Double.parseDouble(raw.trim());
            if (Double.isNaN(v) || Double.isInfinite(v)) {
                throw new IOException("Non-finite number for '" + key + "': " + raw);
            }
            return v;
        } catch (NumberFormatException ex) {
            throw new IOException("Invalid number for '" + key + "': " + raw, ex);
        }
    }
}
