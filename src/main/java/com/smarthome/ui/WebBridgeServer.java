package com.smarthome.ui;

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
import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// lightweight JDK HttpServer REST bridge exposing SmartHome and HomeFileManager to EcoPulse 3D
public class WebBridgeServer {

    private static final int DEFAULT_PORT = 8080;
    private static final int MAX_BODY_BYTES = 256 * 1024;
    private static final File SAVE_FILE = new File("home_data.txt");
    private static final File REPORT_FILE = new File("sdg7-energy-report.txt");

    private final Object lock = new Object();
    private final Set<String> allowedOrigins;
    private SmartHome smartHome;
    private int customApplianceCounter = 100;

    public WebBridgeServer() {
        this(DEFAULT_PORT);
    }

    public WebBridgeServer(int port) {
        this.allowedOrigins = buildAllowedOrigins(port);
        this.smartHome = loadInitialHome();
    }

    private static Set<String> buildAllowedOrigins(int port) {
        Set<String> origins = new HashSet<String>();
        origins.add("http://localhost:5173");
        origins.add("http://127.0.0.1:5173");
        origins.add("http://localhost:8080");
        origins.add("http://127.0.0.1:8080");
        origins.add("http://localhost:" + port);
        origins.add("http://127.0.0.1:" + port);
        return Collections.unmodifiableSet(origins);
    }

    private boolean isAllowedOrigin(String origin) {
        return origin != null && allowedOrigins.contains(origin.trim());
    }

    private static SmartHome loadInitialHome() {
        if (SAVE_FILE.isFile()) {
            try {
                return HomeFileManager.loadState(SAVE_FILE);
            } catch (IOException | RuntimeException ex) {
                System.err.println("Could not load home_data.txt: " + ex.getMessage());
            }
        }
        SmartHome fresh = SmartHome.createDefaultHome();
        try {
            HomeFileManager.saveState(fresh, SAVE_FILE);
        } catch (IOException | RuntimeException ex) {
            // keep running with the default home if the fresh file cannot be written
        }
        return fresh;
    }

    public static void main(String[] args) throws IOException {
        int port = resolvePort(args);
        WebBridgeServer bridge = new WebBridgeServer(port);
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        server.createContext("/api/", bridge.new ApiHandler());
        server.setExecutor(Executors.newFixedThreadPool(4));
        // save home_data.txt when the JVM shuts down
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            synchronized (bridge.lock) {
                try {
                    HomeFileManager.saveState(bridge.smartHome, SAVE_FILE);
                } catch (IOException | RuntimeException ex) {
                    System.err.println("Auto-save to home_data.txt failed: " + ex.getMessage());
                }
            }
        }));
        server.start();
        System.out.println("EcoPulse 3D WebBridgeServer listening on http://127.0.0.1:" + port);
    }

    private static int resolvePort(String[] args) {
        if (args != null && args.length > 0) {
            try {
                return Integer.parseInt(args[0].trim());
            } catch (NumberFormatException ignored) {
                // use default or env var below
            }
        }
        String envPort = System.getenv("ECOPULSE_PORT");
        if (envPort != null && !envPort.trim().isEmpty()) {
            try {
                return Integer.parseInt(envPort.trim());
            } catch (NumberFormatException ignored) {
                // fall back to default port
            }
        }
        return DEFAULT_PORT;
    }

    private final class ApiHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            String origin = exchange.getRequestHeaders().getFirst("Origin");
            addCorsHeaders(exchange.getResponseHeaders(), origin);
            String method = exchange.getRequestMethod();
            if ("OPTIONS".equalsIgnoreCase(method)) {
                if (origin != null && !isAllowedOrigin(origin)) {
                    sendJson(exchange, 403, "{\"error\":\"Origin not allowed\"}");
                    return;
                }
                exchange.sendResponseHeaders(204, -1);
                exchange.close();
                return;
            }

            String path = exchange.getRequestURI().getPath();

            try {
                String responseJson;
                if ("GET".equalsIgnoreCase(method) && "/api/state".equals(path)) {
                    synchronized (lock) {
                        responseJson = buildStateJson(null, Collections.<String>emptyList(), null, null);
                    }
                    sendJson(exchange, 200, responseJson);
                    return;
                }

                if (!"POST".equalsIgnoreCase(method)) {
                    sendJson(exchange, 405, "{\"error\":\"Method not allowed\"}");
                    return;
                }

                if (origin != null && !isAllowedOrigin(origin)) {
                    sendJson(exchange, 403, "{\"error\":\"Origin not allowed\"}");
                    return;
                }

                String contentLengthHeader = exchange.getRequestHeaders().getFirst("Content-Length");
                if (contentLengthHeader != null) {
                    try {
                        if (Long.parseLong(contentLengthHeader.trim()) > MAX_BODY_BYTES) {
                            sendJson(exchange, 413, "{\"error\":\"Payload too large (max 256 KB)\"}");
                            return;
                        }
                    } catch (NumberFormatException ignored) {
                        // fall through to streaming byte cap in readBody
                    }
                }

                String body = readBody(exchange.getRequestBody());

                synchronized (lock) {
                    responseJson = dispatchPost(path, body);
                    autoSave(path);
                }
                sendJson(exchange, 200, responseJson);
            } catch (PayloadTooLargeException ex) {
                sendJson(exchange, 413, "{\"error\":" + jsonString(ex.getMessage()) + "}");
            } catch (IllegalArgumentException ex) {
                sendJson(exchange, 400, "{\"error\":" + jsonString(ex.getMessage()) + "}");
            } catch (Exception ex) {
                sendJson(exchange, 500, "{\"error\":" + jsonString(ex.getMessage() == null ? "Internal server error" : ex.getMessage()) + "}");
            }
        }
    }

    // save home_data.txt right after every state-changing endpoint
    private void autoSave(String path) {
        boolean changes = "/api/toggle".equals(path) || "/api/weather".equals(path)
                || "/api/blackout".equals(path) || "/api/eco".equals(path)
                || "/api/reserve".equals(path) || "/api/appliances/add".equals(path)
                || "/api/step".equals(path) || "/api/hour".equals(path)
                || "/api/overload-test".equals(path) || "/api/reset".equals(path);
        if (!changes) {
            return;
        }
        try {
            HomeFileManager.saveState(smartHome, SAVE_FILE);
        } catch (IOException | RuntimeException ex) {
            System.err.println("Auto-save to home_data.txt failed: " + ex.getMessage());
        }
    }

    private String dispatchPost(String path, String body) throws IOException {
        if ("/api/step".equals(path)) {
            AlertPayload alert = null;
            List<String> shedIds = new ArrayList<String>();
            try {
                HourlySnapshot snap = smartHome.simulateHour();
                if (snap != null && !snap.getShedApplianceNames().isEmpty()) {
                    shedIds = mapNamesToIds(snap.getShedApplianceNames());
                    alert = new AlertPayload(
                            "LOAD_SHEDDING",
                            "Automatic Load Shedding",
                            "Shed non-critical loads: " + String.join(", ", snap.getShedApplianceNames()),
                            0.0
                    );
                }
            } catch (OverloadException ex) {
                alert = new AlertPayload("OVERLOAD", "OverloadException", ex.getMessage(), ex.getExcessLoadKw());
            } catch (BatteryDepletedException ex) {
                alert = new AlertPayload("BATTERY_DEPLETED", "Total Shutdown — Battery Depleted", ex.getMessage(), 0.0);
            }
            return buildStateJson(alert, shedIds, null, null);
        }

        if ("/api/hour".equals(path)) {
            Integer hour = extractJsonInt(body, "hour");
            if (hour == null || hour < 0 || hour > 23) {
                throw new IllegalArgumentException("hour must be an integer between 0 and 23.");
            }
            // preserve every counter while adjusting hour through SmartHome's public restore method
            smartHome.restoreLoadedState(
                    hour.intValue(),
                    smartHome.getDayNumber(),
                    smartHome.getTotalSimulatedHours(),
                    smartHome.getCurrentWeather(),
                    smartHome.isBlackoutMode(),
                    smartHome.getCo2FactorKgPerKwh(),
                    smartHome.getTotalSolarProducedKwh(),
                    smartHome.getTotalSolarToHomeKwh(),
                    smartHome.getTotalSolarToBatteryKwh(),
                    smartHome.getTotalBatteryToHomeKwh(),
                    smartHome.getTotalGridToHomeKwh(),
                    smartHome.getTotalGridToBatteryKwh(),
                    smartHome.getTotalCurtailedSolarKwh()
            );
            return buildStateJson(null, Collections.<String>emptyList(), null, null);
        }

        if ("/api/toggle".equals(path)) {
            String id = extractJsonString(body, "id");
            Boolean active = extractJsonBoolean(body, "active");
            if (id == null || active == null) {
                throw new IllegalArgumentException("id and active are required.");
            }
            AlertPayload alert = null;
            try {
                smartHome.toggleAppliance(id, active.booleanValue());
            } catch (OverloadException ex) {
                alert = new AlertPayload("OVERLOAD", "OverloadException", ex.getMessage(), ex.getExcessLoadKw());
            }
            return buildStateJson(alert, Collections.<String>emptyList(), null, null);
        }

        if ("/api/weather".equals(path)) {
            String weather = extractJsonString(body, "weather");
            if (weather == null || !Weather.isValid(weather.toUpperCase(Locale.US))) {
                throw new IllegalArgumentException("weather must be SUNNY, CLOUDY, or RAINY.");
            }
            smartHome.setCurrentWeather(weather.toUpperCase(Locale.US));
            return buildStateJson(null, Collections.<String>emptyList(), null, null);
        }

        if ("/api/blackout".equals(path)) {
            Boolean active = extractJsonBoolean(body, "active");
            if (active == null) {
                throw new IllegalArgumentException("active boolean is required.");
            }
            smartHome.triggerBlackout(active.booleanValue());
            AlertPayload alert = active.booleanValue()
                    ? new AlertPayload("BLACKOUT", "Grid Blackout Active", "Utility grid disconnected. Non-critical loads auto-shed; emergency battery reserve unlocked.", 0.0)
                    : new AlertPayload("INFO", "Grid Power Restored", "Utility grid restored. Previously auto-shed appliances remain OFF for safety.", 0.0);
            return buildStateJson(alert, Collections.<String>emptyList(), null, null);
        }

        if ("/api/eco".equals(path)) {
            Appliance shed = smartHome.applyEcoMode();
            List<String> shedIds = new ArrayList<String>();
            AlertPayload alert = null;
            if (shed != null) {
                shedIds.add(shed.getId());
                alert = new AlertPayload(
                        "INFO",
                        "Smart Eco Mode Applied",
                        String.format(Locale.US, "Turned OFF heaviest non-critical appliance: %s (%.2f kW).",
                                shed.getName(), shed.getRatedPowerKw()),
                        0.0
                );
            }
            return buildStateJson(alert, shedIds, null, null);
        }

        if ("/api/reserve".equals(path)) {
            Double reserve = extractJsonDouble(body, "reservePercent");
            if (reserve == null) {
                throw new IllegalArgumentException("reservePercent is required.");
            }
            smartHome.setReservePercentage(reserve.doubleValue());
            return buildStateJson(null, Collections.<String>emptyList(), null, null);
        }

        if ("/api/appliances/add".equals(path)) {
            String name = extractJsonString(body, "name");
            Double ratedPowerKw = extractJsonDouble(body, "ratedPowerKw");
            Boolean critical = extractJsonBoolean(body, "critical");
            if (name == null || name.trim().isEmpty() || ratedPowerKw == null || critical == null) {
                throw new IllegalArgumentException("name, ratedPowerKw, and critical are required.");
            }
            String id = nextApplianceId();
            Appliance app = critical.booleanValue()
                    ? new CriticalAppliance(id, name.trim(), ratedPowerKw.doubleValue())
                    : new NonCriticalAppliance(id, name.trim(), ratedPowerKw.doubleValue());
            smartHome.addAppliance(app);
            return buildStateJson(null, Collections.<String>emptyList(), null, null);
        }

        if ("/api/overload-test".equals(path)) {
            return runOverloadTest();
        }

        if ("/api/reset".equals(path)) {
            smartHome.reset();
            return buildStateJson(null, Collections.<String>emptyList(), null, null);
        }

        if ("/api/save".equals(path)) {
            HomeFileManager.saveState(smartHome, SAVE_FILE);
            String saveContent = Files.readString(SAVE_FILE.toPath(), StandardCharsets.UTF_8);
            AlertPayload alert = new AlertPayload("SUCCESS", "Saved home_data.txt", "Saved SmartHome configuration to home_data.txt.", 0.0);
            return buildStateJson(alert, Collections.<String>emptyList(), null, saveContent);
        }

        if ("/api/load".equals(path)) {
            String content = extractJsonString(body, "content");
            if (content != null && !content.trim().isEmpty()) {
                File temp = File.createTempFile("ecopulse-load-", ".txt");
                try {
                    Files.writeString(temp.toPath(), content, StandardCharsets.UTF_8);
                    this.smartHome = HomeFileManager.loadState(temp);
                    HomeFileManager.saveState(this.smartHome, SAVE_FILE);
                } finally {
                    temp.delete();
                }
            } else {
                this.smartHome = HomeFileManager.loadState(SAVE_FILE);
            }
            AlertPayload alert = new AlertPayload("SUCCESS", "Loaded home_data.txt", "Restored SmartHome configuration from # SMART-HOME-SAVE-V1 file.", 0.0);
            return buildStateJson(alert, Collections.<String>emptyList(), null, null);
        }

        if ("/api/report".equals(path)) {
            HomeFileManager.exportSdgReport(smartHome, REPORT_FILE);
            String reportText = Files.readString(REPORT_FILE.toPath(), StandardCharsets.UTF_8);
            AlertPayload alert = new AlertPayload("SUCCESS", "SDG 7 Report Generated", "Exported UN SDG 7 clean energy report to sdg7-energy-report.txt.", 0.0);
            return buildStateJson(alert, Collections.<String>emptyList(), reportText, null);
        }

        throw new IllegalArgumentException("Unknown endpoint: " + path);
    }

    private String runOverloadTest() {
        // turn on non-criticals first so shedding visually demonstrates real device cutoffs
        for (Appliance a : smartHome.getAppliances()) {
            if (!a.isCritical() && !a.isActive()) {
                try {
                    smartHome.toggleAppliance(a.getId(), true);
                } catch (OverloadException ignored) {
                    // ignore if adding already hits limit
                }
            }
        }

        double maxGridKw = smartHome.getGridConnection().getMaxMeterLoadKw();
        double currentLoad = smartHome.getTotalLoadKw();
        double surgeDemandKw = Math.max(maxGridKw + 1.40, currentLoad + 3.80);

        String exceptionMsg = String.format(Locale.US,
                "OverloadException: Peak surge demand %.2f kW exceeded %.2f kW grid limit.",
                surgeDemandKw, maxGridKw);
        double excessKw = Math.max(0.1, surgeDemandKw - maxGridKw);

        boolean wasAvailable = smartHome.getGridConnection().isAvailable();
        smartHome.getGridConnection().setAvailable(true);
        try {
            smartHome.getGridConnection().drawPower(surgeDemandKw);
        } catch (OverloadException ex) {
            exceptionMsg = ex.getMessage();
            excessKw = ex.getExcessLoadKw();
        } finally {
            smartHome.getGridConnection().setAvailable(wasAvailable);
        }

        // sort active non-critical appliances heaviest-first using Appliance.compareTo
        ArrayList<Appliance> nonCriticalActive = new ArrayList<Appliance>();
        for (Appliance a : smartHome.getAppliances()) {
            if (a.isActive() && !a.isCritical()) {
                nonCriticalActive.add(a);
            }
        }
        Collections.sort(nonCriticalActive);

        ArrayList<String> shedIds = new ArrayList<String>();
        ArrayList<String> shedNames = new ArrayList<String>();
        for (int i = nonCriticalActive.size() - 1; i >= 0; i--) {
            Appliance target = nonCriticalActive.get(i);
            target.turnOff();
            target.setAutoDisconnected(true);
            shedIds.add(target.getId());
            shedNames.add(target.getName());
        }

        String summary = shedNames.isEmpty()
                ? exceptionMsg + " All critical loads kept online."
                : exceptionMsg + " Shed Non-Critical devices: " + String.join(", ", shedNames) + ". Critical appliances protected.";

        AlertPayload alert = new AlertPayload("OVERLOAD", "OverloadException — Non-Critical Loads Shed", summary, excessKw);
        return buildStateJson(alert, shedIds, null, null);
    }

    private String nextApplianceId() {
        while (true) {
            String candidate = String.format(Locale.US, "APP-%03d", ++customApplianceCounter);
            if (smartHome.findApplianceById(candidate) == null) {
                return candidate;
            }
        }
    }

    private List<String> mapNamesToIds(List<String> names) {
        List<String> ids = new ArrayList<String>();
        for (String name : names) {
            for (Appliance a : smartHome.getAppliances()) {
                if (a.getName().equals(name)) {
                    ids.add(a.getId());
                    break;
                }
            }
        }
        return ids;
    }

    private String buildStateJson(AlertPayload alert, List<String> shedIds, String reportText, String saveFileContent) {
        SolarPanel solar = smartHome.getSolarPanel();
        BatteryBank bat = smartHome.getBatteryBank();
        GridConnection grid = smartHome.getGridConnection();
        HourlySnapshot flow = smartHome.previewCurrentFlowSnapshot();

        double solarPreviewKw = solar.previewPowerKw(smartHome.getCurrentHour(), smartHome.getCurrentWeather());
        double co2EmittedKg = smartHome.getTotalGridImportedKwh() * smartHome.getCo2FactorKgPerKwh();

        StringBuilder sb = new StringBuilder(2048);
        sb.append('{');
        sb.append("\"backendMode\":\"java\",");
        sb.append("\"dayNumber\":").append(smartHome.getDayNumber()).append(',');
        sb.append("\"currentHour\":").append(smartHome.getCurrentHour()).append(',');
        sb.append("\"totalSimulatedHours\":").append(smartHome.getTotalSimulatedHours()).append(',');
        sb.append("\"weather\":").append(jsonString(smartHome.getCurrentWeather())).append(',');
        sb.append("\"blackoutMode\":").append(smartHome.isBlackoutMode()).append(',');
        sb.append("\"status\":").append(jsonString(flow != null ? flow.getStatus() : smartHome.getStatus())).append(',');
        sb.append("\"co2FactorKgPerKwh\":").append(jsonNum(smartHome.getCo2FactorKgPerKwh())).append(',');

        sb.append("\"solar\":{");
        sb.append("\"ratedCapacityKw\":").append(jsonNum(solar.getMaxCapacityKw())).append(',');
        sb.append("\"efficiency\":").append(jsonNum(solar.getEfficiency())).append(',');
        sb.append("\"active\":").append(solar.isActive()).append(',');
        sb.append("\"currentOutputKw\":").append(jsonNum(solarPreviewKw));
        sb.append("},");

        sb.append("\"battery\":{");
        sb.append("\"capacityKwh\":").append(jsonNum(bat.getCapacityKwh())).append(',');
        sb.append("\"currentChargeKwh\":").append(jsonNum(bat.getCurrentChargeKwh())).append(',');
        sb.append("\"socPercent\":").append(jsonNum(bat.getChargePercentage())).append(',');
        sb.append("\"reservePercent\":").append(jsonNum(bat.getReservePercentage())).append(',');
        sb.append("\"maxChargeRateKw\":").append(jsonNum(bat.getMaxChargeRateKw())).append(',');
        sb.append("\"maxOutputKw\":").append(jsonNum(bat.getMaxOutputKw())).append(',');
        sb.append("\"efficiency\":").append(jsonNum(bat.getEfficiency())).append(',');
        sb.append("\"status\":").append(jsonString(bat.getStatus())).append(',');
        sb.append("\"currentPowerKw\":").append(jsonNum(bat.getCurrentPowerKw()));
        sb.append("},");

        sb.append("\"grid\":{");
        sb.append("\"available\":").append(grid.isAvailable()).append(',');
        sb.append("\"maxLoadKw\":").append(jsonNum(grid.getMaxMeterLoadKw())).append(',');
        sb.append("\"rateEgpPerKwh\":").append(jsonNum(grid.getPricePerKwh())).append(',');
        sb.append("\"currentImportKw\":").append(jsonNum(grid.getCurrentImportKw())).append(',');
        sb.append("\"totalGridUsedKwh\":").append(jsonNum(grid.getTotalGridUsedKwh()));
        sb.append("},");

        sb.append("\"flow\":{");
        sb.append("\"homeLoadKw\":").append(jsonNum(flow != null ? flow.getHomeLoadKw() : smartHome.getTotalLoadKw())).append(',');
        sb.append("\"solarProducedKw\":").append(jsonNum(flow != null ? flow.getSolarProducedKw() : solarPreviewKw)).append(',');
        sb.append("\"solarToHomeKw\":").append(jsonNum(flow != null ? flow.getSolarToHomeKwh() : 0.0)).append(',');
        sb.append("\"solarToBatteryKw\":").append(jsonNum(flow != null ? flow.getSolarToBatteryKwh() : 0.0)).append(',');
        sb.append("\"batteryToHomeKw\":").append(jsonNum(flow != null ? flow.getBatteryToHomeKwh() : 0.0)).append(',');
        sb.append("\"gridToHomeKw\":").append(jsonNum(flow != null ? flow.getGridToHomeKwh() : 0.0)).append(',');
        sb.append("\"gridToBatteryKw\":").append(jsonNum(flow != null ? flow.getGridToBatteryKwh() : 0.0)).append(',');
        sb.append("\"curtailedSolarKw\":").append(jsonNum(flow != null ? flow.getCurtailedSolarKwh() : 0.0)).append(',');
        sb.append("\"status\":").append(jsonString(flow != null ? flow.getStatus() : smartHome.getStatus())).append(',');
        sb.append("\"statusMessage\":").append(jsonString(flow != null ? flow.getStatusMessage() : ""));
        sb.append("},");

        sb.append("\"totals\":{");
        sb.append("\"solarProducedKwh\":").append(jsonNum(smartHome.getTotalSolarProducedKwh())).append(',');
        sb.append("\"solarToHomeKwh\":").append(jsonNum(smartHome.getTotalSolarToHomeKwh())).append(',');
        sb.append("\"solarToBatteryKwh\":").append(jsonNum(smartHome.getTotalSolarToBatteryKwh())).append(',');
        sb.append("\"batteryToHomeKwh\":").append(jsonNum(smartHome.getTotalBatteryToHomeKwh())).append(',');
        sb.append("\"gridToHomeKwh\":").append(jsonNum(smartHome.getTotalGridToHomeKwh())).append(',');
        sb.append("\"gridToBatteryKwh\":").append(jsonNum(smartHome.getTotalGridToBatteryKwh())).append(',');
        sb.append("\"curtailedSolarKwh\":").append(jsonNum(smartHome.getTotalCurtailedSolarKwh())).append(',');
        sb.append("\"cleanEnergyDeliveredKwh\":").append(jsonNum(smartHome.getCleanEnergyDeliveredKwh())).append(',');
        sb.append("\"totalHomeEnergyDeliveredKwh\":").append(jsonNum(smartHome.getTotalHomeEnergyDeliveredKwh())).append(',');
        sb.append("\"cleanEnergyPercentage\":").append(jsonNum(smartHome.getCleanEnergyPercentage())).append(',');
        sb.append("\"totalGridImportedKwh\":").append(jsonNum(smartHome.getTotalGridImportedKwh())).append(',');
        sb.append("\"gridImportCostEgp\":").append(jsonNum(smartHome.getGridImportCostEgp())).append(',');
        sb.append("\"billBeforeSolarEgp\":").append(jsonNum(smartHome.getBillBeforeSolarEgp())).append(',');
        sb.append("\"totalCostSavedEgp\":").append(jsonNum(smartHome.getTotalCostSavedEgp())).append(',');
        sb.append("\"projectedMonthlySavingsEgp\":").append(jsonNum(smartHome.getProjectedMonthlySavingsEgp())).append(',');
        sb.append("\"co2PreventedKg\":").append(jsonNum(smartHome.getCo2PreventedKg())).append(',');
        sb.append("\"co2EmittedKg\":").append(jsonNum(co2EmittedKg));
        sb.append("},");

        sb.append("\"appliances\":[");
        List<Appliance> apps = smartHome.getAppliances();
        for (int i = 0; i < apps.size(); i++) {
            Appliance a = apps.get(i);
            if (i > 0) {
                sb.append(',');
            }
            sb.append('{');
            sb.append("\"id\":").append(jsonString(a.getId())).append(',');
            sb.append("\"name\":").append(jsonString(a.getName())).append(',');
            sb.append("\"ratedPowerKw\":").append(jsonNum(a.getRatedPowerKw())).append(',');
            sb.append("\"critical\":").append(a.isCritical()).append(',');
            sb.append("\"active\":").append(a.isActive()).append(',');
            sb.append("\"autoDisconnected\":").append(a.isAutoDisconnected());
            sb.append('}');
        }
        sb.append("],");

        sb.append("\"eventLog\":[");
        List<SmartHome.LogEntry> logs = smartHome.getEventLog();
        int start = Math.max(0, logs.size() - 25);
        int written = 0;
        for (int i = logs.size() - 1; i >= start; i--) {
            SmartHome.LogEntry entry = logs.get(i);
            if (written > 0) {
                sb.append(',');
            }
            sb.append('{');
            sb.append("\"timestamp\":").append(jsonString(entry.getTimestamp())).append(',');
            sb.append("\"severity\":").append(jsonString(entry.getSeverity())).append(',');
            sb.append("\"title\":").append(jsonString(entry.getTitle())).append(',');
            sb.append("\"message\":").append(jsonString(entry.getMessage()));
            sb.append('}');
            written++;
        }
        sb.append("],");

        sb.append("\"alert\":");
        if (alert == null) {
            sb.append("null");
        } else {
            sb.append('{');
            sb.append("\"type\":").append(jsonString(alert.type)).append(',');
            sb.append("\"title\":").append(jsonString(alert.title)).append(',');
            sb.append("\"message\":").append(jsonString(alert.message)).append(',');
            sb.append("\"excessLoadKw\":").append(jsonNum(alert.excessLoadKw));
            sb.append('}');
        }
        sb.append(',');

        sb.append("\"shedApplianceIds\":[");
        if (shedIds != null) {
            for (int i = 0; i < shedIds.size(); i++) {
                if (i > 0) {
                    sb.append(',');
                }
                sb.append(jsonString(shedIds.get(i)));
            }
        }
        sb.append(']');

        if (reportText != null) {
            sb.append(",\"reportText\":").append(jsonString(reportText));
        }
        if (saveFileContent != null) {
            sb.append(",\"saveFileContent\":").append(jsonString(saveFileContent));
        }
        sb.append('}');
        return sb.toString();
    }

    private static final class AlertPayload {
        final String type;
        final String title;
        final String message;
        final double excessLoadKw;

        AlertPayload(String type, String title, String message, double excessLoadKw) {
            this.type = type;
            this.title = title;
            this.message = message;
            this.excessLoadKw = excessLoadKw;
        }
    }

    private static final class PayloadTooLargeException extends IOException {
        PayloadTooLargeException(String message) {
            super(message);
        }
    }

    private void addCorsHeaders(Headers headers, String origin) {
        headers.set("Vary", "Origin");
        if (isAllowedOrigin(origin)) {
            headers.set("Access-Control-Allow-Origin", origin.trim());
            headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
            headers.set("Access-Control-Allow-Headers", "Content-Type");
        }
        headers.set("Content-Type", "application/json; charset=UTF-8");
    }

    private static void sendJson(HttpExchange exchange, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static String readBody(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int total = 0;
        int n;
        while ((n = in.read(buf)) != -1) {
            total += n;
            if (total > MAX_BODY_BYTES) {
                throw new PayloadTooLargeException("Payload too large (max 256 KB)");
            }
            out.write(buf, 0, n);
        }
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }

    private static String jsonNum(double val) {
        if (!Double.isFinite(val)) {
            return "0.0";
        }
        return String.format(Locale.US, "%.4f", val);
    }

    private static String jsonString(String s) {
        if (s == null) {
            return "null";
        }
        StringBuilder sb = new StringBuilder(s.length() + 8);
        sb.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"') {
                sb.append("\\\"");
            } else if (c == '\\') {
                sb.append("\\\\");
            } else if (c == '\n') {
                sb.append("\\n");
            } else if (c == '\r') {
                sb.append("\\r");
            } else if (c == '\t') {
                sb.append("\\t");
            } else if (c < 0x20) {
                sb.append(String.format(Locale.US, "\\u%04x", (int) c));
            } else {
                sb.append(c);
            }
        }
        sb.append('"');
        return sb.toString();
    }

    private static String extractJsonString(String json, String key) {
        if (json == null) {
            return null;
        }
        Pattern p = Pattern.compile("\"" + Pattern.quote(key) + "\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"");
        Matcher m = p.matcher(json);
        if (!m.find()) {
            return null;
        }
        return unescapeJson(m.group(1));
    }

    private static String unescapeJson(String raw) {
        StringBuilder sb = new StringBuilder(raw.length());
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (c == '\\' && i + 1 < raw.length()) {
                char next = raw.charAt(++i);
                if (next == 'n') {
                    sb.append('\n');
                } else if (next == 'r') {
                    sb.append('\r');
                } else if (next == 't') {
                    sb.append('\t');
                } else if (next == '"' || next == '\\' || next == '/') {
                    sb.append(next);
                } else {
                    sb.append(next);
                }
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    private static Double extractJsonDouble(String json, String key) {
        if (json == null) {
            return null;
        }
        Pattern p = Pattern.compile("\"" + Pattern.quote(key) + "\"\\s*:\\s*(-?\\d+(?:\\.\\d+)?)");
        Matcher m = p.matcher(json);
        if (!m.find()) {
            return null;
        }
        return Double.valueOf(Double.parseDouble(m.group(1)));
    }

    private static Integer extractJsonInt(String json, String key) {
        Double d = extractJsonDouble(json, key);
        return d == null ? null : Integer.valueOf((int) Math.round(d.doubleValue()));
    }

    private static Boolean extractJsonBoolean(String json, String key) {
        if (json == null) {
            return null;
        }
        Pattern p = Pattern.compile("\"" + Pattern.quote(key) + "\"\\s*:\\s*(true|false)");
        Matcher m = p.matcher(json);
        if (!m.find()) {
            return null;
        }
        return Boolean.valueOf(Boolean.parseBoolean(m.group(1)));
    }
}
