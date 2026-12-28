package com.smarthome.ui;

import com.smarthome.exceptions.BatteryDepletedException;
import com.smarthome.exceptions.OverloadException;
import com.smarthome.io.HomeFileManager;
import com.smarthome.model.Appliance;
import com.smarthome.model.CriticalAppliance;
import com.smarthome.model.HourlySnapshot;
import com.smarthome.model.NonCriticalAppliance;
import com.smarthome.model.SmartHome;
import com.smarthome.model.Weather;
import com.smarthome.ui.component.ToastBanner;
import javafx.animation.Animation;
import javafx.animation.KeyFrame;
import javafx.animation.Timeline;
import javafx.application.Platform;
import javafx.beans.property.BooleanProperty;
import javafx.beans.property.DoubleProperty;
import javafx.beans.property.SimpleBooleanProperty;
import javafx.beans.property.SimpleDoubleProperty;
import javafx.beans.property.SimpleStringProperty;
import javafx.beans.property.StringProperty;
import javafx.collections.FXCollections;
import javafx.collections.ObservableList;
import javafx.util.Duration;

import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.BiConsumer;

public class SimulationController {

    @FunctionalInterface
    public interface NotificationListener {
        void onNotify(ToastBanner.Severity severity, String title, String message);
    }

    private static final double STEP_INTERVAL_SECONDS = 1.4;

    private SmartHome smartHome;
    private final Timeline timeline;

    private final DoubleProperty reservePercentage = new SimpleDoubleProperty(40.0);
    private final StringProperty clockText = new SimpleStringProperty("06:00");
    private final StringProperty dateText = new SimpleStringProperty("Day 1 • 0h simulated");
    private final StringProperty statusText = new SimpleStringProperty("System Normal");
    private final StringProperty statusTone = new SimpleStringProperty("normal");
    private final StringProperty locationText = new SimpleStringProperty("Flat Rate • 2.00 EGP/kWh");
    private final BooleanProperty running = new SimpleBooleanProperty(false);
    private final BooleanProperty flowPaused = new SimpleBooleanProperty(false);
    private final BooleanProperty blackoutMode = new SimpleBooleanProperty(false);
    private final StringProperty weather = new SimpleStringProperty(Weather.SUNNY);

    private final ObservableList<Appliance> appliances = FXCollections.observableArrayList();
    private final ObservableList<SmartHome.LogEntry> events = FXCollections.observableArrayList();

    private final List<Runnable> stateListeners = new ArrayList<>();
    private NotificationListener notificationListener;
    private BiConsumer<String, String> criticalAlertHandler;
    private boolean syncingReserveProperty = false;
    private int customApplianceCounter = 100;

    public SimulationController() {
        this(loadInitialHome());
    }

    private static SmartHome loadInitialHome() {
        File defaultFile = new File("home_data.txt");
        if (defaultFile.exists()) {
            try {
                return HomeFileManager.loadState(defaultFile);
            } catch (IOException | RuntimeException ex) {
                // fall back to default home but show why loading failed
                System.err.println("Could not load home_data.txt: " + ex.getMessage());
            }
        }
        SmartHome fresh = SmartHome.createDefaultHome();
        try {
            HomeFileManager.saveState(fresh, defaultFile);
        } catch (IOException | RuntimeException ex) {
            // keep running with the default home if the fresh file cannot be written
        }
        return fresh;
    }

    public void saveToDefaultFile() {
        try {
            HomeFileManager.saveState(smartHome, new File("home_data.txt"));
        } catch (IOException | RuntimeException ex) {
            System.err.println("Auto-save to home_data.txt failed: " + ex.getMessage());
        }
    }

    public SimulationController(SmartHome initialHome) {
        this.smartHome = (initialHome == null) ? SmartHome.createDefaultHome() : initialHome;

        this.timeline = new Timeline(new KeyFrame(Duration.seconds(STEP_INTERVAL_SECONDS), e -> stepOneHourInternal(true)));
        this.timeline.setCycleCount(Animation.INDEFINITE);

        reservePercentage.addListener((obs, oldVal, newVal) -> {
            if (syncingReserveProperty || newVal == null) {
                return;
            }
            double clamped = Math.max(10.0, Math.min(80.0, Math.round(newVal.doubleValue())));
            try {
                smartHome.setReservePercentage(clamped);
                refreshAllState();
            } catch (IllegalArgumentException ex) {
                notifyUser(ToastBanner.Severity.WARNING, "Invalid Reserve Threshold", formatUserFriendlyError(ex));
            }
        });

        syncAllFromModel();
    }

    public void installGlobalExceptionHandler() {
        Thread.setDefaultUncaughtExceptionHandler((thread, throwable) -> {
            String friendly = formatUserFriendlyError(throwable);
            if (Platform.isFxApplicationThread()) {
                pause();
                notifyUser(ToastBanner.Severity.ERROR, "System Protection Notice", friendly);
            } else {
                Platform.runLater(() -> {
                    pause();
                    notifyUser(ToastBanner.Severity.ERROR, "System Protection Notice", friendly);
                });
            }
        });
    }

    public void play() {
        if (running.get()) {
            return;
        }
        flowPaused.set(false);
        running.set(true);
        timeline.play();
        notifyStateListeners();
    }

    public void pause() {
        timeline.pause();
        flowPaused.set(true);
        if (running.get()) {
            running.set(false);
        }
        notifyStateListeners();
    }

    public void stop() {
        timeline.stop();
        running.set(false);
        flowPaused.set(true);
    }

    public void stepOneHour() {
        flowPaused.set(false);
        stepOneHourInternal(false);
    }

    private void stepOneHourInternal(boolean fromTimeline) {
        try {
            HourlySnapshot snapshot = smartHome.simulateHour();
            syncAllFromModel();
            saveToDefaultFile();
            if (snapshot != null && !snapshot.getShedApplianceNames().isEmpty()) {
                notifyUser(ToastBanner.Severity.WARNING,
                        "Automatic Load Shedding Activated",
                        "Disconnected heavy loads to protect electrical capacity: "
                                + String.join(", ", snapshot.getShedApplianceNames()) + ".");
            }
        } catch (BatteryDepletedException ex) {
            pause();
            syncAllFromModel();
            saveToDefaultFile();
            String msg = formatUserFriendlyError(ex);
            notifyUser(ToastBanner.Severity.ERROR, "Total Shutdown — Battery Depleted", msg);
            if (criticalAlertHandler != null) {
                criticalAlertHandler.accept("Battery Depleted — Simulation Paused", msg);
            }
        } catch (OverloadException ex) {
            if (fromTimeline) {
                pause();
            }
            syncAllFromModel();
            saveToDefaultFile();
            notifyUser(ToastBanner.Severity.ERROR, "Electrical Capacity Overload", formatUserFriendlyError(ex));
        } catch (Exception ex) {
            pause();
            syncAllFromModel();
            saveToDefaultFile();
            notifyUser(ToastBanner.Severity.ERROR, "Simulation Error", formatUserFriendlyError(ex));
        }
    }

    public void resetSimulation() {
        pause();
        smartHome.reset();
        syncAllFromModel();
        saveToDefaultFile();
        notifyUser(ToastBanner.Severity.INFO, "Simulation Reset",
                "Clock, battery state, appliances, and energy totals were restored to initial values.");
    }

    public void setWeather(String newWeather) {
        if (newWeather == null || !Weather.isValid(newWeather)) {
            return;
        }
        smartHome.setCurrentWeather(newWeather);
        weather.set(newWeather);
        refreshAllState();
        saveToDefaultFile();
        notifyUser(ToastBanner.Severity.INFO, "Weather Updated",
                "Solar forecast set to " + Weather.getDisplayName(newWeather)
                        + " (" + Math.round(Weather.getMultiplier(newWeather) * 100) + "% irradiance factor).");
    }

    public void toggleBlackout() {
        setBlackout(!smartHome.isBlackoutMode());
    }

    public void setBlackout(boolean active) {
        try {
            smartHome.triggerBlackout(active);
            syncAllFromModel();
            saveToDefaultFile();
            if (active) {
                notifyUser(ToastBanner.Severity.ERROR, "Grid Power Cut Simulated",
                        "National grid is OFFLINE. Non-critical appliances were automatically switched off and battery backup reserve is unlocked.");
            } else {
                notifyUser(ToastBanner.Severity.SUCCESS, "Grid Power Restored",
                        "National grid is back online. Previously auto-shed appliances remain OFF until you manually re-enable them.");
            }
        } catch (Exception ex) {
            notifyUser(ToastBanner.Severity.ERROR, "Blackout Toggle Failed", formatUserFriendlyError(ex));
        }
    }

    public void applyReservePreset(double percent) {
        double clamped = Math.max(10.0, Math.min(80.0, percent));
        reservePercentage.set(clamped);
        saveToDefaultFile();
        notifyUser(ToastBanner.Severity.INFO, "Backup Reserve Updated",
                String.format(Locale.US, "Battery backup reserve threshold set to %.0f%%.", clamped));
    }

    public boolean toggleAppliance(String id, boolean turnOn) {
        try {
            smartHome.toggleAppliance(id, turnOn);
            syncAllFromModel();
            saveToDefaultFile();
            return true;
        } catch (OverloadException ex) {
            syncAllFromModel();
            saveToDefaultFile();
            notifyUser(ToastBanner.Severity.ERROR, "Load Capacity Protection", formatUserFriendlyError(ex));
            return false;
        } catch (Exception ex) {
            syncAllFromModel();
            saveToDefaultFile();
            notifyUser(ToastBanner.Severity.WARNING, "Appliance Update Rejected", formatUserFriendlyError(ex));
            return false;
        }
    }

    public boolean addAppliance(String name, double ratedPowerKw, boolean critical) {
        try {
            String uniqueId = generateUniqueApplianceId();
            Appliance appliance = critical
                    ? new CriticalAppliance(uniqueId, name, ratedPowerKw)
                    : new NonCriticalAppliance(uniqueId, name, ratedPowerKw);
            smartHome.addAppliance(appliance);
            syncAllFromModel();
            saveToDefaultFile();
            notifyUser(ToastBanner.Severity.SUCCESS, "Appliance Added",
                    String.format(Locale.US, "Added \"%s\" (%.2f kW, %s). Toggle it ON when ready.",
                            appliance.getName(), appliance.getRatedPowerKw(),
                            critical ? "Critical" : "Non-Critical"));
            return true;
        } catch (Exception ex) {
            notifyUser(ToastBanner.Severity.ERROR, "Could Not Add Appliance", formatUserFriendlyError(ex));
            return false;
        }
    }

    public boolean editAppliance(String id, String newName, double newRatedPowerKw, boolean critical) {
        try {
            Appliance updated = smartHome.updateAppliance(id, newName, newRatedPowerKw, critical);
            syncAllFromModel();
            saveToDefaultFile();
            notifyUser(ToastBanner.Severity.SUCCESS, "Appliance Updated",
                    String.format(Locale.US, "Saved changes to \"%s\" (%.2f kW).",
                            updated.getName(), updated.getRatedPowerKw()));
            return true;
        } catch (OverloadException ex) {
            syncAllFromModel();
            saveToDefaultFile();
            notifyUser(ToastBanner.Severity.ERROR, "Load Capacity Protection", formatUserFriendlyError(ex));
            return false;
        } catch (Exception ex) {
            notifyUser(ToastBanner.Severity.ERROR, "Could Not Edit Appliance", formatUserFriendlyError(ex));
            return false;
        }
    }

    public boolean cloneAppliance(String id) {
        try {
            Appliance cloned = smartHome.cloneAppliance(id);
            syncAllFromModel();
            saveToDefaultFile();
            notifyUser(ToastBanner.Severity.SUCCESS, "Appliance Cloned",
                    String.format(Locale.US, "Created deep copy \"%s\" (ID: %s, initially OFF).",
                            cloned.getName(), cloned.getId()));
            return true;
        } catch (Exception ex) {
            notifyUser(ToastBanner.Severity.ERROR, "Could Not Clone Appliance", formatUserFriendlyError(ex));
            return false;
        }
    }

    public boolean removeAppliance(String id) {
        try {
            Appliance existing = smartHome.findApplianceById(id);
            boolean removed = smartHome.removeAppliance(id);
            syncAllFromModel();
            saveToDefaultFile();
            if (removed) {
                String name = (existing != null) ? existing.getName() : id;
                notifyUser(ToastBanner.Severity.INFO, "Appliance Removed",
                        "Removed \"" + name + "\" from the home circuit.");
            }
            return removed;
        } catch (Exception ex) {
            notifyUser(ToastBanner.Severity.ERROR, "Could Not Remove Appliance", formatUserFriendlyError(ex));
            return false;
        }
    }

    public void applyEcoMode() {
        try {
            Appliance shed = smartHome.applyEcoMode();
            syncAllFromModel();
            saveToDefaultFile();
            if (shed != null) {
                notifyUser(ToastBanner.Severity.SUCCESS, "Smart Eco Mode Applied",
                        String.format(Locale.US, "Turned off heaviest non-critical appliance: \"%s\" (%.2f kW saved).",
                                shed.getName(), shed.getRatedPowerKw()));
            } else {
                notifyUser(ToastBanner.Severity.INFO, "Smart Eco Mode",
                        "No active non-critical appliances are currently running. Critical loads remain protected.");
            }
        } catch (Exception ex) {
            notifyUser(ToastBanner.Severity.ERROR, "Eco Mode Error", formatUserFriendlyError(ex));
        }
    }

    public boolean updateSettings(double solarCap, double solarEff,
                                  double batCap, double batRes, double batMaxOut, double batMaxChg,
                                  double gridMaxLoad, double flatPricePerKwh, double co2Factor) {
        try {
            smartHome.updateSettings(solarCap, solarEff, batCap, batRes, batMaxOut, batMaxChg,
                    gridMaxLoad, flatPricePerKwh, co2Factor);
            syncAllFromModel();
            saveToDefaultFile();
            notifyUser(ToastBanner.Severity.SUCCESS, "System Settings Applied",
                    "Updated solar array, battery storage, grid meter, and flat-rate pricing.");
            return true;
        } catch (Exception ex) {
            notifyUser(ToastBanner.Severity.ERROR, "Invalid Settings", formatUserFriendlyError(ex));
            return false;
        }
    }

    public boolean saveHomeState(File file) {
        if (file == null) {
            return false;
        }
        try {
            HomeFileManager.saveState(smartHome, file);
            notifyUser(ToastBanner.Severity.SUCCESS, "Home Configuration Saved",
                    "Saved full system state to " + file.getName() + ".");
            return true;
        } catch (IOException | RuntimeException ex) {
            notifyUser(ToastBanner.Severity.ERROR, "Save Failed", formatUserFriendlyError(ex));
            return false;
        }
    }

    public boolean loadHomeState(File file) {
        if (file == null) {
            return false;
        }
        pause();
        try {
            this.smartHome = HomeFileManager.loadState(file);
            syncAllFromModel();
            notifyUser(ToastBanner.Severity.SUCCESS, "Home Configuration Loaded",
                    "Restored saved home state from " + file.getName() + ".");
            return true;
        } catch (IOException | RuntimeException ex) {
            notifyUser(ToastBanner.Severity.ERROR, "Load Failed", formatUserFriendlyError(ex));
            return false;
        }
    }

    public boolean exportSdgReport(File file) {
        if (file == null) {
            return false;
        }
        try {
            HomeFileManager.exportSdgReport(smartHome, file);
            notifyUser(ToastBanner.Severity.SUCCESS, "SDG 7 Report Exported",
                    "Exported UN SDG 7 clean energy and savings report to " + file.getName() + ".");
            return true;
        } catch (IOException | RuntimeException ex) {
            notifyUser(ToastBanner.Severity.ERROR, "Export Failed", formatUserFriendlyError(ex));
            return false;
        }
    }

    public FlowAnimationModel getCurrentFlowModel() {
        return FlowAnimationModel.fromSnapshot(smartHome.previewCurrentFlowSnapshot(), flowPaused.get());
    }

    public FlowAnimationModel getFlowModel(boolean paused) {
        return FlowAnimationModel.fromSnapshot(smartHome.previewCurrentFlowSnapshot(), paused);
    }

    public BooleanProperty flowPausedProperty() {
        return flowPaused;
    }

    public void syncAllFromModel() {
        syncingReserveProperty = true;
        try {
            reservePercentage.set(smartHome.getBatteryBank().getReservePercentage());
        } finally {
            syncingReserveProperty = false;
        }

        clockText.set(String.format(Locale.US, "%02d:00", smartHome.getCurrentHour()));
        dateText.set(String.format(Locale.US, "Day %d • %dh simulated",
                smartHome.getDayNumber(), smartHome.getTotalSimulatedHours()));
        weather.set(smartHome.getCurrentWeather());
        blackoutMode.set(smartHome.isBlackoutMode());
        locationText.set(String.format(Locale.US, "Flat Rate • %.2f EGP/kWh",
                smartHome.getGridConnection().getPricePerKwh()));

        HourlySnapshot livePreview = smartHome.previewCurrentFlowSnapshot();
        updateStatusDisplay(livePreview != null ? livePreview.getStatus() : smartHome.getStatus());

        appliances.setAll(smartHome.getAppliances());

        List<SmartHome.LogEntry> modelEvents = smartHome.getEventLog();
        List<SmartHome.LogEntry> reversed = new ArrayList<>(modelEvents.size());
        for (int i = modelEvents.size() - 1; i >= 0; i--) {
            reversed.add(modelEvents.get(i));
        }
        events.setAll(reversed);

        notifyStateListeners();
    }

    private void refreshAllState() {
        HourlySnapshot livePreview = smartHome.previewCurrentFlowSnapshot();
        updateStatusDisplay(livePreview != null ? livePreview.getStatus() : smartHome.getStatus());
        notifyStateListeners();
    }

    private void updateStatusDisplay(String status) {
        if (status == null || SmartHome.STATUS_NORMAL.equals(status)) {
            statusText.set("System Normal");
            statusTone.set("normal");
        } else if (SmartHome.STATUS_BATTERY_FULL_STANDBY.equals(status)) {
            statusText.set("Battery Full / Standby");
            statusTone.set("info");
        } else if (SmartHome.STATUS_BATTERY_RESERVE_PROTECTED.equals(status)) {
            statusText.set("Reserve Protected");
            statusTone.set("warning");
        } else if (SmartHome.STATUS_EMERGENCY_GRID_RECHARGE.equals(status)) {
            statusText.set("Emergency Grid Recharge");
            statusTone.set("info");
        } else if (SmartHome.STATUS_BLACKOUT_ACTIVE.equals(status)) {
            statusText.set("Blackout — Backup Active");
            statusTone.set("error");
        } else if (SmartHome.STATUS_LOAD_SHEDDING.equals(status)) {
            statusText.set("Load Shedding Active");
            statusTone.set("warning");
        } else if (SmartHome.STATUS_TOTAL_SHUTDOWN.equals(status)) {
            statusText.set("Total Shutdown — Depleted");
            statusTone.set("error");
        } else {
            statusText.set("System Normal");
            statusTone.set("normal");
        }
    }

    private String generateUniqueApplianceId() {
        while (true) {
            String candidate = String.format(Locale.US, "APP-%03d", ++customApplianceCounter);
            if (smartHome.findApplianceById(candidate) == null) {
                return candidate;
            }
        }
    }

    private void notifyStateListeners() {
        for (Runnable listener : stateListeners) {
            listener.run();
        }
    }

    private void notifyUser(ToastBanner.Severity severity, String title, String message) {
        if (notificationListener != null) {
            notificationListener.onNotify(severity, title, message);
        }
    }

    public static String formatUserFriendlyError(Throwable error) {
        if (error == null) {
            return "An unknown error occurred. Your simulation state has been preserved.";
        }
        if (error instanceof OverloadException overload) {
            double excess = overload.getExcessLoadKw();
            if (Double.isFinite(excess) && excess > 0.0) {
                return String.format(Locale.US,
                        "Cannot turn on this appliance. The requested load exceeds the available electrical capacity by %.2f kW.",
                        excess);
            }
            return "Cannot turn on this appliance because the requested load exceeds the available electrical capacity.";
        }
        if (error instanceof BatteryDepletedException) {
            return "Battery energy is depleted during the power cut. All appliances have been safely disconnected and the simulation is paused.";
        }
        if (error instanceof IOException ioEx) {
            String detail = sanitizeMessage(ioEx.getMessage());
            return detail.isEmpty()
                    ? "Could not read or write the selected file. Please check the file path and format."
                    : detail;
        }
        if (error instanceof IllegalArgumentException illegalArg) {
            String detail = sanitizeMessage(illegalArg.getMessage());
            return detail.isEmpty()
                    ? "One or more entered values are out of the allowed range."
                    : detail;
        }
        return "An unexpected issue occurred while updating the energy manager. Your current simulation state has been safely preserved.";
    }

    private static String sanitizeMessage(String raw) {
        if (raw == null) {
            return "";
        }
        String trimmed = raw.trim();
        int newlineIdx = trimmed.indexOf('\n');
        if (newlineIdx >= 0) {
            trimmed = trimmed.substring(0, newlineIdx).trim();
        }
        if (trimmed.startsWith("java.") || trimmed.startsWith("com.smarthome.")) {
            int colon = trimmed.indexOf(':');
            if (colon >= 0 && colon + 1 < trimmed.length()) {
                trimmed = trimmed.substring(colon + 1).trim();
            } else {
                return "";
            }
        }
        return trimmed;
    }

    public SmartHome getSmartHome() { return smartHome; }
    public DoubleProperty reservePercentageProperty() { return reservePercentage; }
    public StringProperty clockTextProperty() { return clockText; }
    public StringProperty dateTextProperty() { return dateText; }
    public StringProperty statusTextProperty() { return statusText; }
    public StringProperty statusToneProperty() { return statusTone; }
    public StringProperty locationTextProperty() { return locationText; }
    public BooleanProperty runningProperty() { return running; }
    public BooleanProperty blackoutModeProperty() { return blackoutMode; }
    public StringProperty weatherProperty() { return weather; }
    public ObservableList<Appliance> getAppliances() { return appliances; }
    public ObservableList<SmartHome.LogEntry> getEvents() { return events; }

    public void addStateListener(Runnable listener) {
        if (listener != null) {
            stateListeners.add(listener);
        }
    }

    public void setNotificationListener(NotificationListener listener) {
        this.notificationListener = listener;
    }

    public void setCriticalAlertHandler(BiConsumer<String, String> handler) {
        this.criticalAlertHandler = handler;
    }
}
