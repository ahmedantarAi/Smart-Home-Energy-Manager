package com.smarthome.ui.dialog;

import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Scene;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.RadioButton;
import javafx.scene.control.TextField;
import javafx.scene.control.ToggleGroup;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.VBox;
import javafx.stage.Modality;
import javafx.stage.Stage;
import javafx.stage.Window;

import java.util.Optional;

public final class ApplianceDialog {

    public static final class ApplianceInput {
        private final String name;
        private final double ratedPowerKw;
        private final boolean critical;

        public ApplianceInput(String name, double ratedPowerKw, boolean critical) {
            this.name = name;
            this.ratedPowerKw = ratedPowerKw;
            this.critical = critical;
        }

        public String getName() {
            return name;
        }

        public double getRatedPowerKw() {
            return ratedPowerKw;
        }

        public boolean isCritical() {
            return critical;
        }
    }

    private ApplianceDialog() {
    }

    public static Optional<ApplianceInput> showAddDialog(Window owner) {
        return showDialog(owner, "Add New Appliance", "", "", false);
    }

    public static Optional<ApplianceInput> showEditDialog(Window owner,
                                                          String initialName,
                                                          double initialPowerKw,
                                                          boolean initialCritical) {
        return showDialog(owner, "Edit Appliance", initialName,
                String.format("%.2f", initialPowerKw), initialCritical);
    }

    private static Optional<ApplianceInput> showDialog(Window owner,
                                                       String title,
                                                       String initialName,
                                                       String initialPowerText,
                                                       boolean initialCritical) {
        Stage stage = new Stage();
        stage.initModality(Modality.APPLICATION_MODAL);
        if (owner != null) {
            stage.initOwner(owner);
        }
        stage.setTitle(title);
        stage.setResizable(false);

        VBox root = new VBox(14);
        root.setPadding(new Insets(22));
        root.setStyle("-fx-background-color: #FFFFFF;");
        root.setPrefWidth(420);

        Label heading = new Label(title);
        heading.getStyleClass().add("section-title");
        heading.setStyle("-fx-font-size: 17px;");

        Label sub = new Label("Configure the appliance electrical rating and blackout priority class.");
        sub.getStyleClass().add("section-subtitle");
        sub.setWrapText(true);

        // Name field
        Label nameLbl = new Label("Appliance Name");
        nameLbl.getStyleClass().add("form-label");
        TextField nameField = new TextField(initialName == null ? "" : initialName);
        nameField.setPromptText("e.g., Living Room AC, Refrigerator, Water Heater");

        // Power field
        Label powerLbl = new Label("Rated Power (kW)");
        powerLbl.getStyleClass().add("form-label");
        TextField powerField = new TextField(initialPowerText == null ? "" : initialPowerText);
        powerField.setPromptText("e.g., 0.25 or 1.80");
        Label powerHint = new Label("Must be a positive number (typical household loads: 0.05 – 3.50 kW).");
        powerHint.getStyleClass().add("form-hint");

        // Priority radio buttons
        Label classLbl = new Label("Priority Classification");
        classLbl.getStyleClass().add("form-label");
        ToggleGroup group = new ToggleGroup();
        RadioButton criticalRadio = new RadioButton("Critical (stays ON during grid blackout if capacity allows)");
        criticalRadio.setToggleGroup(group);
        criticalRadio.setWrapText(true);

        RadioButton nonCriticalRadio = new RadioButton("Non-Critical (auto-shed on blackout & eligible for Eco Mode)");
        nonCriticalRadio.setToggleGroup(group);
        nonCriticalRadio.setWrapText(true);

        if (initialCritical) {
            criticalRadio.setSelected(true);
        } else {
            nonCriticalRadio.setSelected(true);
        }

        VBox priorityBox = new VBox(8, criticalRadio, nonCriticalRadio);
        priorityBox.getStyleClass().add("card-subtle");

        Label errorLbl = new Label();
        errorLbl.getStyleClass().add("form-error");
        errorLbl.setWrapText(true);
        errorLbl.setVisible(false);
        errorLbl.setManaged(false);

        final ApplianceInput[] resultHolder = new ApplianceInput[1];

        Button cancelBtn = new Button("Cancel");
        cancelBtn.getStyleClass().add("btn-secondary");
        cancelBtn.setOnAction(e -> stage.close());

        Button saveBtn = new Button(initialName == null || initialName.isBlank() ? "Add Appliance" : "Save Changes");
        saveBtn.getStyleClass().add("btn-primary");
        saveBtn.setDefaultButton(true);
        saveBtn.setOnAction(e -> {
            String trimmedName = nameField.getText() == null ? "" : nameField.getText().trim();
            if (trimmedName.isEmpty()) {
                showError(errorLbl, "Please enter a valid appliance name.");
                nameField.requestFocus();
                return;
            }
            if (trimmedName.contains("|")) {
                showError(errorLbl, "Appliance name cannot contain the '|' character.");
                nameField.requestFocus();
                return;
            }

            String powerText = powerField.getText() == null ? "" : powerField.getText().trim();
            double kw;
            try {
                kw = Double.parseDouble(powerText);
            } catch (NumberFormatException ex) {
                showError(errorLbl, "Please enter a valid numeric power rating in kW (e.g., 1.50).");
                powerField.requestFocus();
                return;
            }

            if (!Double.isFinite(kw) || kw <= 0.0) {
                showError(errorLbl, "Rated power must be greater than 0.00 kW.");
                powerField.requestFocus();
                return;
            }
            if (kw > 25.0) {
                showError(errorLbl, "Rated power exceeds realistic single-phase residential appliance limits (max 25 kW).");
                powerField.requestFocus();
                return;
            }

            resultHolder[0] = new ApplianceInput(trimmedName, kw, criticalRadio.isSelected());
            stage.close();
        });

        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);
        HBox buttons = new HBox(10, spacer, cancelBtn, saveBtn);
        buttons.setAlignment(Pos.CENTER_RIGHT);

        root.getChildren().addAll(
                heading, sub,
                new VBox(5, nameLbl, nameField),
                new VBox(5, powerLbl, powerField, powerHint),
                new VBox(6, classLbl, priorityBox),
                errorLbl,
                buttons
        );

        Scene scene = new Scene(root);
        var cssUrl = ApplianceDialog.class.getResource("/styles.css");
        if (cssUrl != null) {
            scene.getStylesheets().add(cssUrl.toExternalForm());
        }
        stage.setScene(scene);
        stage.showAndWait();

        return Optional.ofNullable(resultHolder[0]);
    }

    private static void showError(Label errorLbl, String msg) {
        errorLbl.setText(msg);
        errorLbl.setVisible(true);
        errorLbl.setManaged(true);
    }
}
