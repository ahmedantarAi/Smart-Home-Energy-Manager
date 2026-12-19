package com.smarthome.ui.view;

import com.smarthome.model.SmartHome;
import com.smarthome.ui.SimulationController;
import com.smarthome.ui.component.IconFactory;
import com.smarthome.ui.component.KpiCard;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.Separator;
import javafx.scene.layout.ColumnConstraints;
import javafx.scene.layout.GridPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;

import java.util.Locale;

public class AnalyticsView extends VBox {

    private final SimulationController controller;

    private final KpiCard kpiGridCost;
    private final KpiCard kpiPeriodSavings;
    private final KpiCard kpiMonthlyProjection;
    private final KpiCard kpiCo2Impact;

    private final Label tariffHeaderSub;
    private final VBox billComparisonBox;
    private final Label methodologyLabel;

    private final VBox deliveredLedgerBox;
    private final Label emissionSourceLabel;

    public AnalyticsView(SimulationController controller, Runnable onExportAction) {
        this.controller = controller;
        setSpacing(18);
        setPadding(new Insets(18, 24, 28, 24));
        setFillWidth(true);

        Label title = new Label("Financial & UN SDG 7 Analytics");
        title.getStyleClass().add("page-title");
        Label subtitle = new Label("Flat-rate residential electricity cost savings, clean-energy share, and carbon offset telemetry.");
        subtitle.getStyleClass().add("page-subtitle");

        Region headSpacer = new Region();
        HBox.setHgrow(headSpacer, Priority.ALWAYS);

        Button exportBtn = new Button("Export SDG 7 Report", IconFactory.exportIcon(14, Color.WHITE));
        exportBtn.getStyleClass().add("btn-primary");
        exportBtn.setOnAction(e -> {
            if (onExportAction != null) {
                onExportAction.run();
            }
        });

        HBox header = new HBox(12, new VBox(2, title, subtitle), headSpacer, exportBtn);
        header.setAlignment(Pos.CENTER_LEFT);

        // Row 1: 4 Summary KPIs
        GridPane kpiGrid = new GridPane();
        kpiGrid.setHgap(14);
        for (int i = 0; i < 4; i++) {
            ColumnConstraints cc = new ColumnConstraints();
            cc.setPercentWidth(25);
            cc.setHgrow(Priority.ALWAYS);
            kpiGrid.getColumnConstraints().add(cc);
        }

        kpiGridCost = new KpiCard("Grid Import Cost",
                IconFactory.grid(17, Color.web("#475569")), KpiCard.Accent.GRID, false);
        kpiPeriodSavings = new KpiCard("Total Solar Savings",
                IconFactory.coin(18, Color.web("#059669")), KpiCard.Accent.GREEN, false);
        kpiMonthlyProjection = new KpiCard("30-Day Projected Savings",
                IconFactory.analytics(18, Color.web("#2563EB")), KpiCard.Accent.BATTERY, false);
        kpiCo2Impact = new KpiCard("CO₂ Avoided (SDG 7)",
                IconFactory.leaf(18, Color.web("#059669")), KpiCard.Accent.GREEN, false);

        kpiGrid.add(kpiGridCost, 0, 0);
        kpiGrid.add(kpiPeriodSavings, 1, 0);
        kpiGrid.add(kpiMonthlyProjection, 2, 0);
        kpiGrid.add(kpiCo2Impact, 3, 0);

        // Row 2: 2-column detailed breakdown
        GridPane detailGrid = new GridPane();
        detailGrid.setHgap(18);
        ColumnConstraints cLeft = new ColumnConstraints();
        cLeft.setPercentWidth(50);
        cLeft.setHgrow(Priority.ALWAYS);
        ColumnConstraints cRight = new ColumnConstraints();
        cRight.setPercentWidth(50);
        cRight.setHgrow(Priority.ALWAYS);
        detailGrid.getColumnConstraints().addAll(cLeft, cRight);

        // Left Card: Electricity Bill & Savings Breakdown
        VBox tariffCard = new VBox(12);
        tariffCard.getStyleClass().add("card");

        Label tariffTitle = new Label("Electricity Bill & Savings Breakdown");
        tariffTitle.getStyleClass().add("section-title");
        tariffHeaderSub = new Label();
        tariffHeaderSub.getStyleClass().add("section-subtitle");
        tariffHeaderSub.setWrapText(true);

        billComparisonBox = new VBox(8);

        methodologyLabel = new Label();
        methodologyLabel.getStyleClass().add("metric-caption");
        methodologyLabel.setWrapText(true);

        tariffCard.getChildren().addAll(
                new VBox(2, tariffTitle, tariffHeaderSub),
                billComparisonBox,
                new Separator(),
                methodologyLabel
        );

        // Right Card: Cumulative Energy Breakdown (kWh)
        VBox energyCard = new VBox(12);
        energyCard.getStyleClass().add("card");

        Label energyTitle = new Label("Cumulative Energy Breakdown (kWh)");
        energyTitle.getStyleClass().add("section-title");
        Label energySub = new Label("Complete solar, battery, and utility grid energy accounting across simulated hours.");
        energySub.getStyleClass().add("section-subtitle");
        energySub.setWrapText(true);

        deliveredLedgerBox = new VBox(7);

        emissionSourceLabel = new Label();
        emissionSourceLabel.getStyleClass().add("metric-caption");
        emissionSourceLabel.setWrapText(true);

        energyCard.getChildren().addAll(
                new VBox(2, energyTitle, energySub),
                deliveredLedgerBox,
                new Separator(),
                emissionSourceLabel
        );

        detailGrid.add(tariffCard, 0, 0);
        detailGrid.add(energyCard, 1, 0);

        getChildren().addAll(header, kpiGrid, detailGrid);
        refresh();
    }

    public void refresh() {
        SmartHome home = controller.getSmartHome();
        double rate = home.getGridConnection().getPricePerKwh();
        double billBefore = home.getBillBeforeSolarEgp();
        double gridCost = home.getGridImportCostEgp();
        double saved = home.getTotalCostSavedEgp();
        double monthlyProj = home.getProjectedMonthlySavingsEgp();
        double reductionPct = billBefore > 1e-9 ? Math.min(100.0, (saved / billBefore) * 100.0) : 0.0;

        kpiGridCost.setValue(String.format(Locale.US, "%.2f EGP", gridCost));
        kpiGridCost.setSubtitle(String.format(Locale.US, "For %.2f kWh imported from grid", home.getTotalGridImportedKwh()));

        kpiPeriodSavings.setValue(String.format(Locale.US, "%.2f EGP", saved));
        kpiPeriodSavings.setSubtitle(String.format(Locale.US, "%.1f%% estimated bill reduction", reductionPct));

        kpiMonthlyProjection.setValue(String.format(Locale.US, "%.0f EGP/mo", monthlyProj));
        kpiMonthlyProjection.setSubtitle(String.format(Locale.US, "Based on %dh simulated @ %.2f EGP/kWh",
                home.getTotalSimulatedHours(), rate));

        kpiCo2Impact.setValue(String.format(Locale.US, "%.2f kg", home.getCo2PreventedKg()));
        kpiCo2Impact.setSubtitle(String.format(Locale.US, "%.1f%% clean energy share", home.getCleanEnergyPercentage()));

        tariffHeaderSub.setText(String.format(Locale.US,
                "Flat residential rate: %.2f EGP/kWh • %d hours simulated",
                rate, home.getTotalSimulatedHours()));

        billComparisonBox.getChildren().setAll(
                metricRow("Bill Without Solar", String.format(Locale.US, "%.2f EGP", billBefore), false),
                metricRow("Actual Grid Import Cost", String.format(Locale.US, "%.2f EGP", gridCost), false),
                metricRow("Total Solar Savings",
                        String.format(Locale.US, "%.2f EGP (%.1f%%)", saved, reductionPct), true),
                metricRow("Projected 30-Day Savings",
                        String.format(Locale.US, "%.0f EGP / month", monthlyProj), true)
        );
        methodologyLabel.setText(
                "Savings equal clean solar & battery energy delivered to household appliances multiplied by the configured flat electricity rate.");

        deliveredLedgerBox.getChildren().setAll(
                metricRow("Solar Produced", fmtKwh(home.getTotalSolarProducedKwh()), false),
                metricRow("Solar → Home", fmtKwh(home.getTotalSolarToHomeKwh()), false),
                metricRow("Solar → Battery", fmtKwh(home.getTotalSolarToBatteryKwh()), false),
                metricRow("Battery → Home", fmtKwh(home.getTotalBatteryToHomeKwh()), false),
                metricRow("Total Clean Delivered", fmtKwh(home.getCleanEnergyDeliveredKwh()), true),
                metricRow("Grid → Home", fmtKwh(home.getTotalGridToHomeKwh()), false),
                metricRow("Grid → Battery", fmtKwh(home.getTotalGridToBatteryKwh()), false),
                metricRow("Curtailed Solar", fmtKwh(home.getTotalCurtailedSolarKwh()), false)
        );

        emissionSourceLabel.setText(String.format(Locale.US,
                "CO₂ Factor: %.3f kg CO₂/kWh — Applied to %.2f kWh clean energy delivered (UN SDG 7).",
                home.getCo2FactorKgPerKwh(), home.getCleanEnergyDeliveredKwh()));
    }

    private HBox metricRow(String label, String value, boolean highlight) {
        Label left = new Label(label);
        left.setStyle(highlight
                ? "-fx-font-size: 12.5px; -fx-font-weight: bold; -fx-text-fill: #065F46;"
                : "-fx-font-size: 12.5px; -fx-text-fill: #334155;");

        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);

        Label right = new Label(value);
        right.getStyleClass().add(highlight ? "analytics-val-green" : "analytics-val");

        HBox row = new HBox(10, left, spacer, right);
        row.getStyleClass().add(highlight ? "analytics-row-highlight" : "analytics-row");
        row.setAlignment(Pos.CENTER_LEFT);
        return row;
    }

    private static String fmtKwh(double val) {
        return String.format(Locale.US, "%.2f kWh", Double.isFinite(val) ? val : 0.0);
    }
}
