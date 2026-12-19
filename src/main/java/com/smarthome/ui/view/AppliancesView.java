package com.smarthome.ui.view;

import com.smarthome.model.Appliance;
import com.smarthome.model.SmartHome;
import com.smarthome.ui.SimulationController;
import com.smarthome.ui.component.IconFactory;
import com.smarthome.ui.component.ToggleSwitch;
import com.smarthome.ui.dialog.ApplianceDialog;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.Tooltip;
import javafx.scene.layout.ColumnConstraints;
import javafx.scene.layout.GridPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.stage.Window;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

public class AppliancesView extends VBox {

    private enum FilterMode { ALL, ACTIVE, CRITICAL, NON_CRITICAL }

    private final SimulationController controller;
    private final Label loadSummaryLabel;
    private final Label capacitySummaryLabel;
    private final Label countsSummaryLabel;

    private final Button filterAllBtn;
    private final Button filterActiveBtn;
    private final Button filterCriticalBtn;
    private final Button filterNonCriticalBtn;

    private final GridPane cardsGrid;
    private FilterMode currentFilter = FilterMode.ALL;

    public AppliancesView(SimulationController controller) {
        this.controller = controller;
        setSpacing(18);
        setPadding(new Insets(18, 24, 28, 24));
        setFillWidth(true);

        // Header row
        Label title = new Label("Home Appliances & Circuits");
        title.getStyleClass().add("page-title");
        Label subtitle = new Label("Manage household electrical loads, critical blackout circuits, and deep-copy appliance templates.");
        subtitle.getStyleClass().add("page-subtitle");

        Region headSpacer = new Region();
        HBox.setHgrow(headSpacer, Priority.ALWAYS);

        Button ecoBtn = new Button("Smart Eco Mode", IconFactory.leaf(14, Color.WHITE));
        ecoBtn.getStyleClass().add("btn-eco");
        ecoBtn.setOnAction(e -> controller.applyEcoMode());

        Button addBtn = new Button("Add Appliance", IconFactory.plus(14, Color.WHITE));
        addBtn.getStyleClass().add("btn-primary");
        addBtn.setOnAction(e -> handleAdd());

        HBox headerRow = new HBox(10, new VBox(2, title, subtitle), headSpacer, ecoBtn, addBtn);
        headerRow.setAlignment(Pos.CENTER_LEFT);

        // Summary telemetry strip
        loadSummaryLabel = new Label("0.00 kW");
        loadSummaryLabel.getStyleClass().add("kpi-value");
        capacitySummaryLabel = new Label("Solar Array 4.0 kW • Grid Cap 8.0 kW");
        capacitySummaryLabel.getStyleClass().add("section-subtitle");
        countsSummaryLabel = new Label("0 active of 0 devices");
        countsSummaryLabel.getStyleClass().add("status-pill");
        countsSummaryLabel.getStyleClass().add("status-pill-info");

        Region stripSpacer = new Region();
        HBox.setHgrow(stripSpacer, Priority.ALWAYS);

        // Filter pills
        filterAllBtn = createFilterPill("All", FilterMode.ALL);
        filterActiveBtn = createFilterPill("Running", FilterMode.ACTIVE);
        filterCriticalBtn = createFilterPill("Critical", FilterMode.CRITICAL);
        filterNonCriticalBtn = createFilterPill("Non-Critical", FilterMode.NON_CRITICAL);
        HBox filterGroup = new HBox(7, filterAllBtn, filterActiveBtn, filterCriticalBtn, filterNonCriticalBtn);
        filterGroup.setAlignment(Pos.CENTER_RIGHT);

        HBox summaryCard = new HBox(18,
                new VBox(2, new Label("Current Active Load"), loadSummaryLabel, capacitySummaryLabel),
                countsSummaryLabel,
                stripSpacer,
                filterGroup);
        ((Label) ((VBox) summaryCard.getChildren().get(0)).getChildren().get(0)).getStyleClass().add("kpi-title");
        summaryCard.getStyleClass().add("card");
        summaryCard.setAlignment(Pos.CENTER_LEFT);

        // 2-column responsive card grid
        cardsGrid = new GridPane();
        cardsGrid.setHgap(14);
        cardsGrid.setVgap(14);
        ColumnConstraints c1 = new ColumnConstraints();
        c1.setPercentWidth(50);
        c1.setHgrow(Priority.ALWAYS);
        ColumnConstraints c2 = new ColumnConstraints();
        c2.setPercentWidth(50);
        c2.setHgrow(Priority.ALWAYS);
        cardsGrid.getColumnConstraints().addAll(c1, c2);

        getChildren().addAll(headerRow, summaryCard, cardsGrid);
        updateFilterStyles();
        refresh();
    }

    private Button createFilterPill(String text, FilterMode mode) {
        Button btn = new Button(text);
        btn.getStyleClass().add("preset-pill");
        btn.setOnAction(e -> {
            currentFilter = mode;
            updateFilterStyles();
            refresh();
        });
        return btn;
    }

    private void updateFilterStyles() {
        filterAllBtn.getStyleClass().remove("preset-pill-active");
        filterActiveBtn.getStyleClass().remove("preset-pill-active");
        filterCriticalBtn.getStyleClass().remove("preset-pill-active");
        filterNonCriticalBtn.getStyleClass().remove("preset-pill-active");

        switch (currentFilter) {
            case ALL -> filterAllBtn.getStyleClass().add("preset-pill-active");
            case ACTIVE -> filterActiveBtn.getStyleClass().add("preset-pill-active");
            case CRITICAL -> filterCriticalBtn.getStyleClass().add("preset-pill-active");
            case NON_CRITICAL -> filterNonCriticalBtn.getStyleClass().add("preset-pill-active");
        }
    }

    public void refresh() {
        SmartHome home = controller.getSmartHome();
        List<Appliance> all = home.getAppliances();

        long activeCount = all.stream().filter(Appliance::isActive).count();
        long criticalCount = all.stream().filter(Appliance::isCritical).count();

        loadSummaryLabel.setText(String.format(Locale.US, "%.2f kW", home.getTotalLoadKw()));
        capacitySummaryLabel.setText(String.format(Locale.US,
                "Solar Array: %.1f kW  •  Grid Meter Limit: %.1f kW  •  %s",
                home.getSolarPanel().getMaxCapacityKw(),
                home.getGridConnection().getMaxMeterLoadKw(),
                home.isBlackoutMode() ? "BLACKOUT MODE (Grid Offline)" : "Grid Online"));
        countsSummaryLabel.setText(String.format(Locale.US,
                "%d / %d Active  •  %d Critical", activeCount, all.size(), criticalCount));

        cardsGrid.getChildren().clear();

        List<Appliance> filtered = all.stream().filter(a -> switch (currentFilter) {
            case ALL -> true;
            case ACTIVE -> a.isActive();
            case CRITICAL -> a.isCritical();
            case NON_CRITICAL -> !a.isCritical();
        }).toList();

        if (filtered.isEmpty()) {
            Label empty = new Label("No appliances match the selected filter.");
            empty.getStyleClass().add("section-subtitle");
            VBox emptyCard = new VBox(empty);
            emptyCard.getStyleClass().add("card");
            emptyCard.setAlignment(Pos.CENTER);
            emptyCard.setPadding(new Insets(36));
            cardsGrid.add(emptyCard, 0, 0, 2, 1);
            return;
        }

        int idx = 0;
        for (Appliance a : filtered) {
            VBox card = buildApplianceCard(a);
            cardsGrid.add(card, idx % 2, idx / 2);
            idx++;
        }
    }

    private VBox buildApplianceCard(Appliance a) {
        VBox card = new VBox(11);
        card.getStyleClass().add("appliance-card");
        if (a.isActive()) {
            card.getStyleClass().add("appliance-card-on");
        } else if (a.isAutoDisconnected()) {
            card.getStyleClass().add("appliance-card-shed");
        }

        // Top Row: Name + Badges on left, Animated ToggleSwitch on right
        Label nameLbl = new Label(a.getName());
        nameLbl.getStyleClass().add("appliance-name");

        Label priorityBadge = new Label(a.isCritical() ? "CRITICAL" : "NON-CRITICAL");
        priorityBadge.getStyleClass().add(a.isCritical() ? "badge-critical" : "badge-non-critical");

        Label statePill;
        if (a.isActive()) {
            statePill = new Label("RUNNING");
            statePill.getStyleClass().add("state-pill-on");
        } else if (a.isAutoDisconnected()) {
            statePill = new Label("AUTO-SHED");
            statePill.getStyleClass().add("state-pill-shed");
        } else {
            statePill = new Label("OFF");
            statePill.getStyleClass().add("state-pill-off");
        }

        HBox badges = new HBox(6, priorityBadge, statePill);
        badges.setAlignment(Pos.CENTER_LEFT);

        VBox titleCol = new VBox(4, nameLbl, badges);

        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);

        ToggleSwitch toggle = new ToggleSwitch(a.isActive());
        toggle.setOnToggleRequested(requestedOn -> {
            boolean accepted = controller.toggleAppliance(a.getId(), requestedOn);
            if (!accepted) {
                toggle.setSelectedImmediate(a.isActive());
            }
        });

        HBox topRow = new HBox(10, titleCol, spacer, toggle);
        topRow.setAlignment(Pos.CENTER_LEFT);

        // Bottom Row: Power rating + ID on left, Edit / Clone / Delete buttons on right
        Label powerLbl = new Label(String.format(Locale.US, "%.2f kW", a.getRatedPowerKw()));
        powerLbl.getStyleClass().add("appliance-power");
        Label idLbl = new Label(String.format(Locale.US, "ID: %s  •  Drawing %.2f kW",
                a.getId(), a.consumePowerKw()));
        idLbl.getStyleClass().add("metric-caption");

        VBox powerBox = new VBox(1, powerLbl, idLbl);

        Region botSpacer = new Region();
        HBox.setHgrow(botSpacer, Priority.ALWAYS);

        Button editBtn = new Button("", IconFactory.edit(14, Color.web("#475569")));
        editBtn.getStyleClass().add("btn-icon-ghost");
        editBtn.setTooltip(new Tooltip("Edit appliance name, power rating, or priority"));
        editBtn.setOnAction(e -> handleEdit(a));

        Button cloneBtn = new Button("", IconFactory.copy(14, Color.web("#475569")));
        cloneBtn.getStyleClass().add("btn-icon-ghost");
        cloneBtn.setTooltip(new Tooltip("Clone appliance (deep copy, starts OFF)"));
        cloneBtn.setOnAction(e -> controller.cloneAppliance(a.getId()));

        Button deleteBtn = new Button("", IconFactory.trash(14, Color.web("#EF4444")));
        deleteBtn.getStyleClass().add("btn-danger-ghost");
        deleteBtn.setTooltip(new Tooltip("Remove appliance from home"));
        deleteBtn.setOnAction(e -> controller.removeAppliance(a.getId()));

        HBox actions = new HBox(4, editBtn, cloneBtn, deleteBtn);
        actions.setAlignment(Pos.CENTER_RIGHT);

        HBox bottomRow = new HBox(10, powerBox, botSpacer, actions);
        bottomRow.setAlignment(Pos.CENTER_LEFT);

        card.getChildren().addAll(topRow, bottomRow);
        return card;
    }

    private void handleAdd() {
        Window owner = getScene() == null ? null : getScene().getWindow();
        Optional<ApplianceDialog.ApplianceInput> result = ApplianceDialog.showAddDialog(owner);
        result.ifPresent(in -> controller.addAppliance(in.getName(), in.getRatedPowerKw(), in.isCritical()));
    }

    private void handleEdit(Appliance a) {
        Window owner = getScene() == null ? null : getScene().getWindow();
        Optional<ApplianceDialog.ApplianceInput> result = ApplianceDialog.showEditDialog(
                owner, a.getName(), a.getRatedPowerKw(), a.isCritical());
        result.ifPresent(in -> controller.editAppliance(a.getId(), in.getName(), in.getRatedPowerKw(), in.isCritical()));
    }
}
