package com.smarthome.ui.view;

import com.smarthome.model.Appliance;
import com.smarthome.model.BatteryBank;
import com.smarthome.model.GridConnection;
import com.smarthome.model.HourlySnapshot;
import com.smarthome.model.SmartHome;
import com.smarthome.model.SolarPanel;
import com.smarthome.model.Weather;
import com.smarthome.ui.FlowAnimationModel;
import com.smarthome.ui.SimulationController;
import com.smarthome.ui.component.BatteryGauge;
import com.smarthome.ui.component.EnergyFlowVisualizer;
import com.smarthome.ui.component.IconFactory;
import com.smarthome.ui.component.KpiCard;
import javafx.beans.binding.Bindings;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.chart.AreaChart;
import javafx.scene.chart.CategoryAxis;
import javafx.scene.chart.NumberAxis;
import javafx.scene.chart.XYChart;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.ListCell;
import javafx.scene.control.ListView;
import javafx.scene.control.Separator;
import javafx.scene.control.Slider;
import javafx.scene.control.Tooltip;
import javafx.scene.layout.ColumnConstraints;
import javafx.scene.layout.GridPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.scene.shape.Circle;

import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public class DashboardView extends VBox {

    private final SimulationController controller;

    private final EnergyFlowVisualizer flowVisualizer;
    private final Label systemStatusPill;
    private final Label inverterReadoutLabel;
    private final Label flowDetailFootnote;

    private final BatteryGauge batteryGauge;
    private final Slider reserveSlider;
    private final Label reserveValueLabel;
    private final Button ecoPresetBtn;
    private final Button balancedPresetBtn;
    private final Button stormPresetBtn;

    private final KpiCard kpiCleanEnergy;
    private final KpiCard kpiMoneySaved;
    private final KpiCard kpiCo2Avoided;
    private final KpiCard kpiSolarProduced;
    private final KpiCard kpiGridImported;
    private final KpiCard kpiBatterySoc;

    private final AreaChart<String, Number> energyChart;
    private final XYChart.Series<String, Number> solarSeries;
    private final XYChart.Series<String, Number> loadSeries;
    private final XYChart.Series<String, Number> batterySeries;
    private final XYChart.Series<String, Number> gridSeries;
    private final Label chartCountLabel;

    private final ListView<SmartHome.LogEntry> eventListView;

    public DashboardView(SimulationController controller,
                         Runnable onSaveAction,
                         Runnable onLoadAction,
                         Runnable onExportAction) {
        this.controller = controller;
        setSpacing(18);
        setPadding(new Insets(18, 24, 28, 24));
        setFillWidth(true);

        GridPane heroGrid = new GridPane();
        heroGrid.setHgap(18);
        ColumnConstraints colFlow = new ColumnConstraints();
        colFlow.setPercentWidth(62);
        colFlow.setHgrow(Priority.ALWAYS);
        ColumnConstraints colBattery = new ColumnConstraints();
        colBattery.setPercentWidth(38);
        colBattery.setHgrow(Priority.ALWAYS);
        heroGrid.getColumnConstraints().addAll(colFlow, colBattery);

        // --- Hero Left Card: Live Energy Routing ---
        VBox flowCard = new VBox(12);
        flowCard.getStyleClass().add("card");
        flowCard.setMinWidth(0);

        Label flowTitle = new Label("Live Energy Routing");
        flowTitle.getStyleClass().add("section-title");
        inverterReadoutLabel = new Label("Solar Array: 0.00 / 4.0 kW  •  Grid Cap: 8.0 kW");
        inverterReadoutLabel.getStyleClass().add("section-subtitle");
        VBox flowHeadLeft = new VBox(2, flowTitle, inverterReadoutLabel);

        Region flowHeadSpacer = new Region();
        HBox.setHgrow(flowHeadSpacer, Priority.ALWAYS);

        systemStatusPill = new Label("System Normal");
        systemStatusPill.getStyleClass().addAll("status-pill", "status-pill-normal");
        systemStatusPill.setMinWidth(Region.USE_PREF_SIZE);

        HBox flowHeader = new HBox(10, flowHeadLeft, flowHeadSpacer, systemStatusPill);
        flowHeader.setAlignment(Pos.CENTER_LEFT);

        flowVisualizer = new EnergyFlowVisualizer();

        flowDetailFootnote = new Label("Press Play or +1h in the top bar to observe live hybrid solar, battery, and grid flows.");
        flowDetailFootnote.getStyleClass().add("metric-caption");
        flowDetailFootnote.setWrapText(true);

        HBox flowLegend = new HBox(16,
                legendDot("#F59E0B", "Solar"),
                legendDot("#3B82F6", "Battery"),
                legendDot("#10B981", "Home"),
                legendDot("#475569", "Grid"));
        flowLegend.setAlignment(Pos.CENTER_LEFT);

        VBox flowFooter = new VBox(6, flowLegend, flowDetailFootnote);
        flowCard.getChildren().addAll(flowHeader, flowVisualizer, flowFooter);

        // --- Hero Right Card: Battery & Reserve Controls ---
        VBox batteryCard = new VBox(13);
        batteryCard.getStyleClass().add("card");
        batteryCard.setMinWidth(0);
        batteryCard.setFillWidth(true);

        Label batTitle = new Label("LFP Home Battery & Controls");
        batTitle.getStyleClass().add("section-title");
        Label batSub = new Label("Reserve floor protection with instant blackout unlock");
        batSub.getStyleClass().add("section-subtitle");

        batteryGauge = new BatteryGauge();

        Label reserveTitle = new Label("Backup Reserve Threshold");
        reserveTitle.getStyleClass().add("form-label");

        reserveValueLabel = new Label();
        reserveValueLabel.setStyle("-fx-font-size: 13.5px; -fx-font-weight: bold; -fx-text-fill: #1D4ED8;");
        reserveValueLabel.textProperty().bind(
                Bindings.format(Locale.US, "%.0f%%", controller.reservePercentageProperty()));

        Region resSpacer = new Region();
        HBox.setHgrow(resSpacer, Priority.ALWAYS);
        HBox reserveHeader = new HBox(8, reserveTitle, resSpacer, reserveValueLabel);
        reserveHeader.setAlignment(Pos.CENTER_LEFT);

        reserveSlider = new Slider(10.0, 80.0, 40.0);
        reserveSlider.getStyleClass().add("reserve-slider");
        reserveSlider.setMinWidth(0);
        reserveSlider.setMaxWidth(Double.MAX_VALUE);
        reserveSlider.setMajorTickUnit(10.0);
        reserveSlider.setMinorTickCount(0);
        reserveSlider.setBlockIncrement(5.0);
        reserveSlider.setShowTickMarks(true);
        reserveSlider.setShowTickLabels(true);
        reserveSlider.valueProperty().bindBidirectional(controller.reservePercentageProperty());
        reserveSlider.valueProperty().addListener((obs, oldV, newV) -> {
            if (newV != null) {
                batteryGauge.setReservePreview(newV.doubleValue(), controller.blackoutModeProperty().get());
                updatePresetPillStyles(newV.doubleValue());
            }
        });

        ecoPresetBtn = new Button("Eco 20%");
        ecoPresetBtn.getStyleClass().add("preset-pill");
        ecoPresetBtn.setMinWidth(Region.USE_PREF_SIZE);
        ecoPresetBtn.setOnAction(e -> controller.applyReservePreset(20.0));

        balancedPresetBtn = new Button("Balanced 40%");
        balancedPresetBtn.getStyleClass().add("preset-pill");
        balancedPresetBtn.setMinWidth(Region.USE_PREF_SIZE);
        balancedPresetBtn.setOnAction(e -> controller.applyReservePreset(40.0));

        stormPresetBtn = new Button("Storm 60%");
        stormPresetBtn.getStyleClass().add("preset-pill");
        stormPresetBtn.setMinWidth(Region.USE_PREF_SIZE);
        stormPresetBtn.setOnAction(e -> controller.applyReservePreset(60.0));

        HBox presetRow = new HBox(8, ecoPresetBtn, balancedPresetBtn, stormPresetBtn);
        presetRow.setAlignment(Pos.CENTER_LEFT);

        VBox reserveSection = new VBox(6, reserveHeader, reserveSlider, presetRow);
        reserveSection.setMinWidth(0);
        reserveSection.setFillWidth(true);

        Button ecoModeBtn = new Button("Smart Eco Mode — Shed Heaviest Load",
                IconFactory.leaf(15, Color.WHITE));
        ecoModeBtn.getStyleClass().add("btn-eco");
        ecoModeBtn.setMaxWidth(Double.MAX_VALUE);
        ecoModeBtn.setTooltip(new Tooltip("Sorts active non-critical appliances and turns off the highest-power load. Never affects critical devices."));
        ecoModeBtn.setOnAction(e -> controller.applyEcoMode());

        Label ecoCaption = new Label("Automatically powers down the heaviest active non-critical load while preserving critical circuits.");
        ecoCaption.getStyleClass().add("metric-caption");
        ecoCaption.setWrapText(true);

        batteryCard.getChildren().addAll(
                new VBox(2, batTitle, batSub),
                batteryGauge,
                new Separator(),
                reserveSection,
                new Separator(),
                new VBox(6, ecoModeBtn, ecoCaption)
        );

        heroGrid.add(flowCard, 0, 0);
        heroGrid.add(batteryCard, 1, 0);
        GridPane.setVgrow(flowCard, Priority.ALWAYS);
        GridPane.setVgrow(batteryCard, Priority.ALWAYS);

        GridPane kpiGrid = new GridPane();
        kpiGrid.setHgap(14);
        kpiGrid.setVgap(14);
        for (int i = 0; i < 3; i++) {
            ColumnConstraints cc = new ColumnConstraints();
            cc.setPercentWidth(100.0 / 3.0);
            cc.setHgrow(Priority.ALWAYS);
            kpiGrid.getColumnConstraints().add(cc);
        }

        kpiCleanEnergy = new KpiCard("Clean Energy Share",
                IconFactory.leaf(18, Color.web("#059669")), KpiCard.Accent.GREEN, true);
        kpiMoneySaved = new KpiCard("Est. Money Saved",
                IconFactory.coin(18, Color.web("#059669")), KpiCard.Accent.GREEN, false);
        kpiCo2Avoided = new KpiCard("CO₂ Emissions Avoided",
                IconFactory.shield(18, Color.web("#059669")), KpiCard.Accent.GREEN, false);
        kpiSolarProduced = new KpiCard("Solar Produced",
                IconFactory.sun(18, Color.web("#D97706")), KpiCard.Accent.SOLAR, false);
        kpiGridImported = new KpiCard("Grid Imported",
                IconFactory.grid(17, Color.web("#475569")), KpiCard.Accent.GRID, false);
        kpiBatterySoc = new KpiCard("Battery State of Charge",
                IconFactory.battery(18, Color.web("#2563EB")), KpiCard.Accent.BATTERY, true);

        kpiGrid.add(kpiCleanEnergy, 0, 0);
        kpiGrid.add(kpiMoneySaved, 1, 0);
        kpiGrid.add(kpiCo2Avoided, 2, 0);
        kpiGrid.add(kpiSolarProduced, 0, 1);
        kpiGrid.add(kpiGridImported, 1, 1);
        kpiGrid.add(kpiBatterySoc, 2, 1);

        GridPane bottomGrid = new GridPane();
        bottomGrid.setHgap(18);
        ColumnConstraints colChart = new ColumnConstraints();
        colChart.setPercentWidth(62);
        colChart.setHgrow(Priority.ALWAYS);
        ColumnConstraints colEvents = new ColumnConstraints();
        colEvents.setPercentWidth(38);
        colEvents.setHgrow(Priority.ALWAYS);
        bottomGrid.getColumnConstraints().addAll(colChart, colEvents);

        VBox chartCard = new VBox(10);
        chartCard.getStyleClass().add("card");
        chartCard.setMinWidth(0);

        Label chartTitle = new Label("Live 24-Hour Energy Profile");
        chartTitle.getStyleClass().add("section-title");
        chartCountLabel = new Label("Showing real recorded hourly simulation snapshots (0h recorded)");
        chartCountLabel.getStyleClass().add("section-subtitle");

        Region chartSpacer = new Region();
        HBox.setHgrow(chartSpacer, Priority.ALWAYS);

        Button quickSave = new Button("Save", IconFactory.save(13, Color.web("#334155")));
        quickSave.getStyleClass().add("btn-secondary");
        quickSave.setMinWidth(Region.USE_PREF_SIZE);
        quickSave.setOnAction(e -> {
            if (onSaveAction != null) {
                onSaveAction.run();
            }
        });

        Button quickLoad = new Button("Load", IconFactory.load(13, Color.web("#334155")));
        quickLoad.getStyleClass().add("btn-secondary");
        quickLoad.setMinWidth(Region.USE_PREF_SIZE);
        quickLoad.setOnAction(e -> {
            if (onLoadAction != null) {
                onLoadAction.run();
            }
        });

        Button quickExport = new Button("Export", IconFactory.exportIcon(13, Color.web("#047857")));
        quickExport.getStyleClass().add("btn-secondary");
        quickExport.setMinWidth(Region.USE_PREF_SIZE);
        quickExport.setTooltip(new Tooltip("Export UN SDG 7 clean energy & savings report"));
        quickExport.setOnAction(e -> {
            if (onExportAction != null) {
                onExportAction.run();
            }
        });

        HBox chartHeader = new HBox(8,
                new VBox(2, chartTitle, chartCountLabel),
                chartSpacer, quickSave, quickLoad, quickExport);
        chartHeader.setAlignment(Pos.CENTER_LEFT);

        CategoryAxis xAxis = new CategoryAxis();
        xAxis.setLabel("Simulated Hour");
        NumberAxis yAxis = new NumberAxis();
        yAxis.setLabel("Power (kW)");
        yAxis.setAutoRanging(true);

        energyChart = new AreaChart<>(xAxis, yAxis);
        energyChart.getStyleClass().add("energy-chart");
        energyChart.setAnimated(false);
        energyChart.setCreateSymbols(false);
        energyChart.setLegendVisible(true);
        energyChart.setPrefHeight(270);
        energyChart.setMinHeight(245);

        solarSeries = new XYChart.Series<>();
        solarSeries.setName("Solar Production");

        loadSeries = new XYChart.Series<>();
        loadSeries.setName("Home Load");

        batterySeries = new XYChart.Series<>();
        batterySeries.setName("Battery Output");

        gridSeries = new XYChart.Series<>();
        gridSeries.setName("Grid Import");

        energyChart.getData().addAll(List.of(solarSeries, loadSeries, batterySeries, gridSeries));
        chartCard.getChildren().addAll(chartHeader, energyChart);

        VBox eventCard = new VBox(10);
        eventCard.getStyleClass().add("card");
        eventCard.setMinWidth(0);

        Label eventTitle = new Label("System Event Log");
        eventTitle.getStyleClass().add("section-title");
        Label eventSub = new Label("Live operational telemetry, shedding & reserve notices");
        eventSub.getStyleClass().add("section-subtitle");

        eventListView = new ListView<>(controller.getEvents());
        eventListView.getStyleClass().add("event-list");
        eventListView.setPrefHeight(270);
        eventListView.setMinHeight(245);
        eventListView.setPlaceholder(new Label("No events recorded yet. Start simulation to monitor system telemetry."));
        eventListView.setCellFactory(lv -> new EventListCell());
        VBox.setVgrow(eventListView, Priority.ALWAYS);

        eventCard.getChildren().addAll(new VBox(2, eventTitle, eventSub), eventListView);

        bottomGrid.add(chartCard, 0, 0);
        bottomGrid.add(eventCard, 1, 0);

        getChildren().addAll(heroGrid, kpiGrid, bottomGrid);

        controller.flowPausedProperty().addListener((obs, oldV, newV) ->
                flowVisualizer.setPaused(Boolean.TRUE.equals(newV)));

        updatePresetPillStyles(controller.reservePercentageProperty().get());
        refresh();
    }

    public void refresh() {
        SmartHome home = controller.getSmartHome();
        SolarPanel solar = home.getSolarPanel();
        BatteryBank battery = home.getBatteryBank();
        GridConnection grid = home.getGridConnection();
        HourlySnapshot snap = home.previewCurrentFlowSnapshot();
        boolean blackout = home.isBlackoutMode();

        systemStatusPill.setText(controller.statusTextProperty().get());
        systemStatusPill.getStyleClass().removeAll(
                "status-pill-normal", "status-pill-info", "status-pill-warning", "status-pill-error", "status-pill-neutral");
        systemStatusPill.getStyleClass().add("status-pill-" + controller.statusToneProperty().get());

        double solarKw = (snap != null)
                ? snap.getSolarProducedKw()
                : solar.previewPowerKw(home.getCurrentHour(), home.getCurrentWeather());

        inverterReadoutLabel.setText(String.format(Locale.US,
                "Solar Array: %.2f / %.1f kW  •  Grid Cap: %.1f kW  •  Active Load: %.2f kW",
                solarKw, solar.getMaxCapacityKw(), grid.getMaxMeterLoadKw(), home.getTotalLoadKw()));

        FlowAnimationModel model = controller.getCurrentFlowModel();
        Map<EnergyFlowVisualizer.Route, Double> flowsKw = new EnumMap<>(EnergyFlowVisualizer.Route.class);
        Map<EnergyFlowVisualizer.Route, Double> durations = new EnumMap<>(EnergyFlowVisualizer.Route.class);

        mapRoute(model, FlowAnimationModel.FlowPath.SOLAR_TO_HOME, EnergyFlowVisualizer.Route.SOLAR_TO_HOME, flowsKw, durations);
        mapRoute(model, FlowAnimationModel.FlowPath.SOLAR_TO_BATTERY, EnergyFlowVisualizer.Route.SOLAR_TO_BATTERY, flowsKw, durations);
        mapRoute(model, FlowAnimationModel.FlowPath.BATTERY_TO_HOME, EnergyFlowVisualizer.Route.BATTERY_TO_HOME, flowsKw, durations);
        mapRoute(model, FlowAnimationModel.FlowPath.GRID_TO_HOME, EnergyFlowVisualizer.Route.GRID_TO_HOME, flowsKw, durations);
        mapRoute(model, FlowAnimationModel.FlowPath.GRID_TO_BATTERY, EnergyFlowVisualizer.Route.GRID_TO_BATTERY, flowsKw, durations);

        double homeKw = (snap != null) ? snap.getHomeLoadKw() : home.getTotalLoadKw();
        double gridKw = (snap != null) ? (snap.getGridToHomeKwh() + snap.getGridToBatteryKwh()) : grid.getCurrentImportKw();
        long activeAppCount = home.getAppliances().stream().filter(Appliance::isActive).count();

        String solarSub = Weather.getDisplayName(home.getCurrentWeather())
                + String.format(Locale.US, " • %.1f kWp array", solar.getMaxCapacityKw());
        if (snap != null && snap.getCurtailedSolarKwh() > 0.01) {
            solarSub = String.format(Locale.US, "Full/Standby • %.2f kW curtailed", snap.getCurtailedSolarKwh());
        }

        String batSub = String.format(Locale.US, "%s • %.2f / %.1f kWh",
                formatBatteryStatus(battery.getStatus()),
                battery.getCurrentChargeKwh(), battery.getCapacityKwh());

        String homeSub = String.format(Locale.US, "%d of %d appliances ON",
                activeAppCount, home.getAppliances().size());

        String gridSub = String.format(Locale.US, "Online • Max %.1f kW meter", grid.getMaxMeterLoadKw());

        flowVisualizer.updateFlow(
                String.format(Locale.US, "%.2f kW", solarKw), solarSub,
                String.format(Locale.US, "%.1f%%", battery.getChargePercentage()), batSub,
                String.format(Locale.US, "%.2f kW", homeKw), homeSub,
                String.format(Locale.US, "%.2f kW", gridKw), gridSub,
                flowsKw, durations,
                controller.flowPausedProperty().get(),
                blackout
        );

        if (snap != null && snap.getStatusMessage() != null && !snap.getStatusMessage().isBlank()) {
            flowDetailFootnote.setText(snap.getStatusMessage());
        } else {
            flowDetailFootnote.setText("Ready • Press Play or +1h to simulate hourly hybrid energy dispatch.");
        }

        double signedBatPower = battery.getCurrentPowerKw();
        if (snap != null) {
            double inKw = snap.getSolarToBatteryKwh() + snap.getGridToBatteryKwh();
            double outKw = snap.getBatteryToHomeKwh();
            if (inKw > 1e-4) {
                signedBatPower = inKw;
            } else if (outKw > 1e-4) {
                signedBatPower = -outKw;
            } else {
                signedBatPower = 0.0;
            }
        }
        batteryGauge.updateState(
                battery.getChargePercentage(),
                battery.getCurrentChargeKwh(),
                battery.getCapacityKwh(),
                battery.getReservePercentage(),
                signedBatPower,
                formatBatteryStatus(battery.getStatus()),
                batteryStatusTone(battery.getStatus()),
                blackout
        );
        updatePresetPillStyles(battery.getReservePercentage());

        double cleanPct = home.getCleanEnergyPercentage();
        kpiCleanEnergy.setValue(String.format(Locale.US, "%.1f%%", cleanPct));
        kpiCleanEnergy.setSubtitle(String.format(Locale.US, "%.2f of %.2f kWh clean",
                home.getCleanEnergyDeliveredKwh(), home.getTotalHomeEnergyDeliveredKwh()));
        kpiCleanEnergy.setProgress(cleanPct / 100.0);

        kpiMoneySaved.setValue(String.format(Locale.US, "%.2f EGP", home.getTotalCostSavedEgp()));
        kpiMoneySaved.setSubtitle(String.format(Locale.US, "Projected %.0f EGP/mo • %.2f EGP/kWh",
                home.getProjectedMonthlySavingsEgp(), grid.getPricePerKwh()));

        kpiCo2Avoided.setValue(String.format(Locale.US, "%.2f kg", home.getCo2PreventedKg()));
        kpiCo2Avoided.setSubtitle(String.format(Locale.US, "Grid factor %.3f kg CO₂/kWh",
                home.getCo2FactorKgPerKwh()));

        kpiSolarProduced.setValue(String.format(Locale.US, "%.2f kWh", home.getTotalSolarProducedKwh()));
        double solarCaptured = home.getTotalSolarToHomeKwh() + home.getTotalSolarToBatteryKwh();
        kpiSolarProduced.setSubtitle(String.format(Locale.US, "%.2f used/stored • %.2f curtailed",
                solarCaptured, home.getTotalCurtailedSolarKwh()));

        kpiGridImported.setValue(String.format(Locale.US, "%.2f kWh", home.getTotalGridImportedKwh()));
        kpiGridImported.setSubtitle(String.format(Locale.US, "%.2f home • %.2f recharge",
                home.getTotalGridToHomeKwh(), home.getTotalGridToBatteryKwh()));

        double soc = battery.getChargePercentage();
        kpiBatterySoc.setValue(String.format(Locale.US, "%.1f%%", soc));
        kpiBatterySoc.setSubtitle(String.format(Locale.US, "%.2f kWh • Reserve %.0f%%",
                battery.getCurrentChargeKwh(), battery.getReservePercentage()));
        kpiBatterySoc.setProgress(soc / 100.0);

        refreshChart(home.getHourlyHistory());
    }

    private void refreshChart(List<HourlySnapshot> history) {
        solarSeries.getData().clear();
        loadSeries.getData().clear();
        batterySeries.getData().clear();
        gridSeries.getData().clear();

        if (history == null || history.isEmpty()) {
            chartCountLabel.setText("Showing real recorded hourly simulation snapshots (0h recorded)");
            return;
        }

        int total = history.size();
        int start = Math.max(0, total - 24);
        int windowCount = total - start;
        chartCountLabel.setText(String.format(Locale.US,
                "Showing last %d simulated hour%s (%d total hours recorded)",
                windowCount, windowCount == 1 ? "" : "s", total));

        for (int i = start; i < total; i++) {
            HourlySnapshot s = history.get(i);
            String xLabel = (total > 24)
                    ? String.format(Locale.US, "D%d %02d:00", s.getDayNumber(), s.getHour())
                    : String.format(Locale.US, "%02d:00", s.getHour());

            solarSeries.getData().add(new XYChart.Data<>(xLabel, safe(s.getSolarProducedKw())));
            loadSeries.getData().add(new XYChart.Data<>(xLabel, safe(s.getHomeLoadKw())));
            batterySeries.getData().add(new XYChart.Data<>(xLabel, safe(s.getBatteryToHomeKwh())));
            gridSeries.getData().add(new XYChart.Data<>(xLabel, safe(s.getGridToHomeKwh() + s.getGridToBatteryKwh())));
        }
    }

    private static void mapRoute(FlowAnimationModel model,
                                 FlowAnimationModel.FlowPath sourcePath,
                                 EnergyFlowVisualizer.Route uiRoute,
                                 Map<EnergyFlowVisualizer.Route, Double> flowsKw,
                                 Map<EnergyFlowVisualizer.Route, Double> durations) {
        flowsKw.put(uiRoute, model.getPowerKw(sourcePath));
        double dur = model.getDurationSeconds(sourcePath);
        durations.put(uiRoute, dur > 0.0 ? dur : 2.0);
    }

    private void updatePresetPillStyles(double reservePct) {
        ecoPresetBtn.getStyleClass().remove("preset-pill-active");
        balancedPresetBtn.getStyleClass().remove("preset-pill-active");
        stormPresetBtn.getStyleClass().remove("preset-pill-active");

        if (Math.abs(reservePct - 20.0) < 0.6) {
            ecoPresetBtn.getStyleClass().add("preset-pill-active");
        } else if (Math.abs(reservePct - 40.0) < 0.6) {
            balancedPresetBtn.getStyleClass().add("preset-pill-active");
        } else if (Math.abs(reservePct - 60.0) < 0.6) {
            stormPresetBtn.getStyleClass().add("preset-pill-active");
        }
    }

    private static HBox legendDot(String hexColor, String text) {
        Circle c = new Circle(4.5, Color.web(hexColor));
        Label lbl = new Label(text);
        lbl.setStyle("-fx-font-size: 11.5px; -fx-text-fill: #475569; -fx-font-weight: bold;");
        lbl.setMinWidth(Region.USE_PREF_SIZE);
        HBox box = new HBox(5, c, lbl);
        box.setAlignment(Pos.CENTER_LEFT);
        box.setMinWidth(Region.USE_PREF_SIZE);
        return box;
    }

    private static String formatBatteryStatus(String status) {
        if (BatteryBank.STATUS_CHARGING.equals(status)) {
            return "Charging";
        } else if (BatteryBank.STATUS_DISCHARGING.equals(status)) {
            return "Discharging";
        } else if (BatteryBank.STATUS_FULL_STANDBY.equals(status)) {
            return "Full / Standby";
        } else if (BatteryBank.STATUS_RESERVE_LIMIT.equals(status)) {
            return "Reserve Protected";
        } else if (BatteryBank.STATUS_DEPLETED.equals(status)) {
            return "Depleted";
        }
        return "Idle";
    }

    private static String batteryStatusTone(String status) {
        if (BatteryBank.STATUS_CHARGING.equals(status)) {
            return "normal";
        } else if (BatteryBank.STATUS_DISCHARGING.equals(status) || BatteryBank.STATUS_FULL_STANDBY.equals(status)) {
            return "info";
        } else if (BatteryBank.STATUS_RESERVE_LIMIT.equals(status)) {
            return "warning";
        } else if (BatteryBank.STATUS_DEPLETED.equals(status)) {
            return "error";
        }
        return "neutral";
    }

    private static double safe(double v) {
        return Double.isFinite(v) && v > 0.0 ? v : 0.0;
    }

    public void dispose() {
        flowVisualizer.stopAnimations();
    }

    private static final class EventListCell extends ListCell<SmartHome.LogEntry> {
        @Override
        protected void updateItem(SmartHome.LogEntry item, boolean empty) {
            super.updateItem(item, empty);
            if (empty || item == null) {
                setGraphic(null);
                setText(null);
                return;
            }

            String sev = item.getSeverity();
            Label chip = new Label(sev);
            chip.getStyleClass().add("event-chip");
            if (SmartHome.LogEntry.SUCCESS.equals(sev)) {
                chip.getStyleClass().add("event-chip-success");
            } else if (SmartHome.LogEntry.WARNING.equals(sev)) {
                chip.getStyleClass().add("event-chip-warning");
            } else if (SmartHome.LogEntry.ERROR.equals(sev)) {
                chip.getStyleClass().add("event-chip-error");
            } else {
                chip.getStyleClass().add("event-chip-info");
            }

            Label timeLbl = new Label(item.getTimestamp());
            timeLbl.getStyleClass().add("event-time");

            Region spacer = new Region();
            HBox.setHgrow(spacer, Priority.ALWAYS);

            HBox top = new HBox(7, chip, timeLbl, spacer);
            top.setAlignment(Pos.CENTER_LEFT);

            Label titleLbl = new Label(item.getTitle());
            titleLbl.getStyleClass().add("event-title");
            titleLbl.setWrapText(true);

            Label msgLbl = new Label(item.getMessage());
            msgLbl.getStyleClass().add("event-msg");
            msgLbl.setWrapText(true);

            VBox box = new VBox(3, top, titleLbl, msgLbl);
            box.getStyleClass().add("event-row");
            box.setMaxWidth(Double.MAX_VALUE);
            setGraphic(box);
            setText(null);
        }
    }
}
