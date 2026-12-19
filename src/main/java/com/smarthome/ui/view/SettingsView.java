package com.smarthome.ui.view;

import com.smarthome.model.BatteryBank;
import com.smarthome.model.GridConnection;
import com.smarthome.model.SmartHome;
import com.smarthome.model.SolarPanel;
import com.smarthome.ui.SimulationController;
import com.smarthome.ui.component.IconFactory;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.TextField;
import javafx.scene.control.Tooltip;
import javafx.scene.layout.ColumnConstraints;
import javafx.scene.layout.GridPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;

import java.util.Locale;

public class SettingsView extends VBox {

    private final SimulationController controller;

    private final TextField solarCapacityField;
    private final TextField solarEfficiencyField;

    private final TextField batteryCapacityField;
    private final TextField batteryReserveField;
    private final TextField batteryMaxOutputField;
    private final TextField batteryMaxChargeField;

    private final TextField gridMaxLoadField;
    private final TextField flatPriceField;
    private final TextField emissionFactorField;

    private final Label validationErrorLabel;

    public SettingsView(SimulationController controller) {
        this.controller = controller;

        setSpacing(18);
        setPadding(new Insets(18, 24, 28, 24));
        setFillWidth(true);

        Label title = new Label("System Configuration & Parameters");
        title.getStyleClass().add("page-title");
        Label subtitle = new Label("Customize rooftop solar PV sizing, LFP battery limits, grid meter capacity, and flat-rate billing.");
        subtitle.getStyleClass().add("page-subtitle");

        Region headSpacer = new Region();
        HBox.setHgrow(headSpacer, Priority.ALWAYS);

        Button defaultsBtn = new Button("Restore Defaults", IconFactory.reset(14, Color.web("#334155")));
        defaultsBtn.getStyleClass().add("btn-secondary");
        defaultsBtn.setOnAction(e -> {
            if (controller.updateSettings(4.0, 0.85, 8.0, 40.0, 3.0, 2.0, 8.0, 2.00, 0.500)) {
                refresh();
                clearError();
            }
        });

        Button applyBtn = new Button("Apply Settings", IconFactory.check(14, Color.WHITE));
        applyBtn.getStyleClass().add("btn-primary");
        applyBtn.setOnAction(e -> handleApply());

        HBox header = new HBox(10, new VBox(2, title, subtitle), headSpacer, defaultsBtn, applyBtn);
        header.setAlignment(Pos.CENTER_LEFT);

        validationErrorLabel = new Label();
        validationErrorLabel.getStyleClass().add("form-error");
        validationErrorLabel.setWrapText(true);
        validationErrorLabel.setVisible(false);
        validationErrorLabel.setManaged(false);

        // --- Card 1: Rooftop Solar PV ---
        solarCapacityField = createField("4.00", "Peak solar array capacity in kW (> 0)");
        solarEfficiencyField = createField("0.85", "Solar conversion efficiency (0.10 – 1.00)");

        GridPane solarGrid = twoColGrid();
        solarGrid.add(fieldBlock("Solar Array Capacity (kW)", solarCapacityField,
                "Default: 4.00 kW residential rooftop system."), 0, 0);
        solarGrid.add(fieldBlock("Solar Efficiency (0.10 – 1.00)", solarEfficiencyField,
                "Overall panel & conversion efficiency (default: 0.85)."), 1, 0);

        VBox solarCard = sectionCard("Rooftop Solar PV",
                "Configure peak solar generation capacity and panel efficiency.", solarGrid);

        // --- Card 2: Home Battery Storage ---
        batteryCapacityField = createField("8.00", "Total usable LFP battery capacity in kWh (> 0)");
        batteryReserveField = createField("40.0", "Normal-mode reserve floor (10 – 80%); unlocked during blackout");
        batteryMaxOutputField = createField("3.00", "Maximum continuous battery discharge rate in kW (> 0)");
        batteryMaxChargeField = createField("2.00", "Maximum continuous battery charge rate in kW (> 0)");

        GridPane batGrid = twoColGrid();
        batGrid.add(fieldBlock("Battery Capacity (kWh)", batteryCapacityField, "Default: 8.00 kWh LFP bank."), 0, 0);
        batGrid.add(fieldBlock("Backup Reserve Floor (10 – 80%)", batteryReserveField, "Protected during normal grid operation."), 1, 0);
        batGrid.add(fieldBlock("Max Discharge Rate (kW)", batteryMaxOutputField, "Default: 3.00 kW."), 0, 1);
        batGrid.add(fieldBlock("Max Charge Rate (kW)", batteryMaxChargeField, "Default: 2.00 kW."), 1, 1);

        VBox batteryCard = sectionCard("Home Battery Storage",
                "Configure LFP storage capacity, reserve floor, and charge/discharge power limits.", batGrid);

        // --- Card 3: National Grid & Flat-Rate Pricing ---
        gridMaxLoadField = createField("8.00", "Maximum residential meter capacity in kW (> 0; default 8.0 kW)");
        flatPriceField = createField("2.00", "Flat electricity price in EGP per kWh (>= 0; default 2.00 EGP/kWh)");
        emissionFactorField = createField("0.500", "Grid electricity carbon intensity in kg CO₂ per kWh (> 0; default 0.500)");

        GridPane gridPane = twoColGrid();
        gridPane.add(fieldBlock("Grid Max Meter Load (kW)", gridMaxLoadField, "Residential breaker cap (default: 8.00 kW)."), 0, 0);
        gridPane.add(fieldBlock("Flat Electricity Rate (EGP/kWh)", flatPriceField, "Used to compute bill and solar savings (default: 2.00)."), 1, 0);
        gridPane.add(fieldBlock("CO₂ Emission Factor (kg/kWh)", emissionFactorField, "Used to compute UN SDG 7 avoided emissions."), 0, 1);

        VBox gridCard = sectionCard("National Grid & Flat-Rate Pricing",
                "Electrical safety ceiling, flat tariff rate, and SDG 7 carbon factor.", gridPane);

        getChildren().addAll(header, validationErrorLabel, solarCard, batteryCard, gridCard);
        refresh();
    }

    public void refresh() {
        SmartHome home = controller.getSmartHome();
        SolarPanel solar = home.getSolarPanel();
        BatteryBank bat = home.getBatteryBank();
        GridConnection grid = home.getGridConnection();

        solarCapacityField.setText(String.format(Locale.US, "%.2f", solar.getMaxCapacityKw()));
        solarEfficiencyField.setText(String.format(Locale.US, "%.2f", solar.getEfficiency()));
        batteryCapacityField.setText(String.format(Locale.US, "%.2f", bat.getCapacityKwh()));
        batteryReserveField.setText(String.format(Locale.US, "%.1f", bat.getReservePercentage()));
        batteryMaxOutputField.setText(String.format(Locale.US, "%.2f", bat.getMaxOutputKw()));
        batteryMaxChargeField.setText(String.format(Locale.US, "%.2f", bat.getMaxChargeRateKw()));
        gridMaxLoadField.setText(String.format(Locale.US, "%.2f", grid.getMaxMeterLoadKw()));
        flatPriceField.setText(String.format(Locale.US, "%.2f", grid.getPricePerKwh()));
        emissionFactorField.setText(String.format(Locale.US, "%.3f", home.getCo2FactorKgPerKwh()));
    }

    private void handleApply() {
        clearError();
        try {
            double solarCap = parsePositive(solarCapacityField, "Solar Array Capacity (kW)");
            double solarEff = parseRange(solarEfficiencyField, "Solar Efficiency", 0.10, 1.00);
            double batCap = parsePositive(batteryCapacityField, "Battery Capacity (kWh)");
            double batRes = parseRange(batteryReserveField, "Backup Reserve Floor (%)", 10.0, 80.0);
            double batOut = parsePositive(batteryMaxOutputField, "Max Discharge Rate (kW)");
            double batChg = parsePositive(batteryMaxChargeField, "Max Charge Rate (kW)");
            double gridMax = parsePositive(gridMaxLoadField, "Grid Max Meter Load (kW)");
            double flatRate = parseRange(flatPriceField, "Flat Electricity Rate (EGP/kWh)", 0.0, 1000.0);
            double co2 = parseRange(emissionFactorField, "CO₂ Emission Factor (kg/kWh)", 0.01, 5.00);

            if (controller.updateSettings(solarCap, solarEff, batCap, batRes, batOut, batChg, gridMax, flatRate, co2)) {
                refresh();
            }
        } catch (IllegalArgumentException ex) {
            showError(ex.getMessage());
        }
    }

    private static double parsePositive(TextField field, String label) {
        double v = parseDouble(field, label);
        if (v <= 0.0) {
            throw new IllegalArgumentException(label + " must be greater than 0.");
        }
        return v;
    }

    private static double parseRange(TextField field, String label, double min, double max) {
        double v = parseDouble(field, label);
        if (v < min || v > max) {
            throw new IllegalArgumentException(
                    String.format(Locale.US, "%s must be between %.2f and %.2f.", label, min, max));
        }
        return v;
    }

    private static double parseDouble(TextField field, String label) {
        String txt = field.getText() == null ? "" : field.getText().trim();
        try {
            double v = Double.parseDouble(txt);
            if (!Double.isFinite(v)) {
                throw new IllegalArgumentException(label + " must be a finite number.");
            }
            return v;
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("Please enter a valid number for " + label + ".");
        }
    }

    private static TextField createField(String initial, String tooltipText) {
        TextField tf = new TextField(initial);
        tf.setTooltip(new Tooltip(tooltipText));
        return tf;
    }

    private static VBox fieldBlock(String label, javafx.scene.Node control, String hint) {
        Label lbl = new Label(label);
        lbl.getStyleClass().add("form-label");
        Label hintLbl = new Label(hint);
        hintLbl.getStyleClass().add("form-hint");
        hintLbl.setWrapText(true);
        return new VBox(5, lbl, control, hintLbl);
    }

    private static VBox sectionCard(String title, String sub, GridPane grid) {
        VBox card = new VBox(14);
        card.getStyleClass().add("card");
        Label t = new Label(title);
        t.getStyleClass().add("section-title");
        Label s = new Label(sub);
        s.getStyleClass().add("section-subtitle");
        card.getChildren().addAll(new VBox(2, t, s), grid);
        return card;
    }

    private static GridPane twoColGrid() {
        GridPane gp = new GridPane();
        gp.setHgap(18);
        gp.setVgap(14);
        ColumnConstraints c1 = new ColumnConstraints();
        c1.setPercentWidth(50);
        c1.setHgrow(Priority.ALWAYS);
        ColumnConstraints c2 = new ColumnConstraints();
        c2.setPercentWidth(50);
        c2.setHgrow(Priority.ALWAYS);
        gp.getColumnConstraints().addAll(c1, c2);
        return gp;
    }

    private void showError(String msg) {
        validationErrorLabel.setText(msg);
        validationErrorLabel.setVisible(true);
        validationErrorLabel.setManaged(true);
    }

    private void clearError() {
        validationErrorLabel.setVisible(false);
        validationErrorLabel.setManaged(false);
    }
}
