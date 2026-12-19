package com.smarthome.ui.component;

import javafx.animation.FadeTransition;
import javafx.animation.KeyFrame;
import javafx.animation.KeyValue;
import javafx.animation.Timeline;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Label;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Pane;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.scene.paint.CycleMethod;
import javafx.scene.paint.LinearGradient;
import javafx.scene.paint.Stop;
import javafx.scene.shape.Line;
import javafx.scene.shape.Rectangle;
import javafx.util.Duration;

public class BatteryGauge extends VBox {

    private static final double TANK_HEIGHT = 44.0;

    private final Label socLabel;
    private final Label kwhLabel;
    private final Label statusPill;
    private final Label directionBadge;
    private final Label emergencyBadge;
    private final Label reserveMarkerLabel;

    private final Pane tankPane;
    private final Rectangle fillRect;
    private final Rectangle bgRect;
    private final Line reserveLine;
    private final Rectangle sheenRect;

    private double currentSocPercent = 80.0;
    private double reservePercent = 40.0;
    private double tankInnerWidth = 240.0;
    private Timeline fillTimeline;
    private FadeTransition pulseTransition;

    public BatteryGauge() {
        setSpacing(10);
        setFillWidth(true);

        // Top row: Big SOC % + kWh on left, Status Pill on right
        socLabel = new Label("80.0%");
        socLabel.getStyleClass().add("battery-percent-big");

        kwhLabel = new Label("6.40 / 8.00 kWh stored");
        kwhLabel.getStyleClass().add("section-subtitle");

        VBox leftNums = new VBox(1, socLabel, kwhLabel);

        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);

        statusPill = new Label("Standby");
        statusPill.getStyleClass().addAll("status-pill", "status-pill-info");

        directionBadge = new Label("0.00 kW Idle");
        directionBadge.getStyleClass().addAll("status-pill", "status-pill-neutral");

        VBox rightPills = new VBox(5, statusPill, directionBadge);
        rightPills.setAlignment(Pos.CENTER_RIGHT);

        HBox topRow = new HBox(10, leftNums, spacer, rightPills);
        topRow.setAlignment(Pos.CENTER_LEFT);

        // Battery tank visual with terminal nub
        tankPane = new Pane();
        tankPane.setMinWidth(0);
        tankPane.setPrefHeight(TANK_HEIGHT + 20);
        tankPane.setMinHeight(TANK_HEIGHT + 20);
        tankPane.setMaxHeight(TANK_HEIGHT + 20);

        Rectangle tankClip = new Rectangle();
        tankClip.widthProperty().bind(tankPane.widthProperty());
        tankClip.heightProperty().bind(tankPane.heightProperty());
        tankPane.setClip(tankClip);

        bgRect = new Rectangle(0, 0, tankInnerWidth, TANK_HEIGHT);
        bgRect.setArcWidth(14);
        bgRect.setArcHeight(14);
        bgRect.setFill(Color.web("#F1F5F9"));
        bgRect.setStroke(Color.web("#CBD5E1"));
        bgRect.setStrokeWidth(1.5);

        fillRect = new Rectangle(2, 2, tankInnerWidth * 0.80 - 4, TANK_HEIGHT - 4);
        fillRect.setArcWidth(11);
        fillRect.setArcHeight(11);
        fillRect.setFill(buildFillGradient(80.0, 40.0, false));

        sheenRect = new Rectangle(4, 4, tankInnerWidth - 8, (TANK_HEIGHT - 8) * 0.38);
        sheenRect.setArcWidth(8);
        sheenRect.setArcHeight(8);
        sheenRect.setFill(Color.rgb(255, 255, 255, 0.22));
        sheenRect.setMouseTransparent(true);

        reserveLine = new Line(0, -2, 0, TANK_HEIGHT + 3);
        reserveLine.setStroke(Color.web("#1E293B"));
        reserveLine.setStrokeWidth(2.0);
        reserveLine.getStrokeDashArray().setAll(4.0, 3.0);

        reserveMarkerLabel = new Label("Reserve 40%");
        reserveMarkerLabel.setStyle("-fx-font-size: 10px; -fx-font-weight: bold; -fx-text-fill: #475569;");
        reserveMarkerLabel.setLayoutY(TANK_HEIGHT + 4);

        tankPane.getChildren().addAll(bgRect, fillRect, sheenRect, reserveLine, reserveMarkerLabel);

        // Battery positive terminal nub on the right
        Rectangle cap = new Rectangle(7, 20);
        cap.setArcWidth(4);
        cap.setArcHeight(4);
        cap.setFill(Color.web("#94A3B8"));
        StackPane capWrap = new StackPane(cap);
        capWrap.setPadding(new Insets(0, 0, 18, 0));
        capWrap.setAlignment(Pos.CENTER);

        HBox.setHgrow(tankPane, Priority.ALWAYS);
        HBox tankRow = new HBox(4, tankPane, capWrap);
        tankRow.setAlignment(Pos.CENTER_LEFT);

        // Emergency reserve unlock indicator (hidden unless blackout)
        emergencyBadge = new Label("Emergency Reserve Unlocked — 0% Floor Active (Blackout)");
        emergencyBadge.getStyleClass().addAll("status-pill", "status-pill-error");
        emergencyBadge.setMaxWidth(Double.MAX_VALUE);
        emergencyBadge.setAlignment(Pos.CENTER);
        emergencyBadge.setVisible(false);
        emergencyBadge.setManaged(false);

        getChildren().addAll(topRow, tankRow, emergencyBadge);

        // Responsive width adjustment
        tankPane.widthProperty().addListener((obs, oldW, newW) -> {
            double w = newW.doubleValue();
            if (w > 40) {
                tankInnerWidth = w;
                bgRect.setWidth(tankInnerWidth);
                sheenRect.setWidth(Math.max(0, tankInnerWidth - 8));
                updateFillImmediate();
                updateReserveMarkerPosition();
            }
        });

        updateReserveMarkerPosition();
    }

    public void updateState(double socPercent,
                            double storedKwh,
                            double capacityKwh,
                            double reservePct,
                            double powerKw,
                            String statusLabelText,
                            String statusTone,
                            boolean emergencyMode) {
        double safeSoc = clamp(socPercent, 0.0, 100.0);
        double safeReserve = clamp(reservePct, 10.0, 80.0);
        this.currentSocPercent = safeSoc;
        this.reservePercent = safeReserve;

        socLabel.setText(String.format("%.1f%%", safeSoc));
        kwhLabel.setText(String.format("%.2f / %.2f kWh stored", Math.max(0.0, storedKwh), Math.max(0.0, capacityKwh)));

        statusPill.setText(statusLabelText);
        statusPill.getStyleClass().removeAll(
                "status-pill-normal", "status-pill-info", "status-pill-warning", "status-pill-error", "status-pill-neutral");
        statusPill.getStyleClass().add("status-pill-" + statusTone);

        // Direction badge + subtle pulse when active
        stopPulse();
        directionBadge.getStyleClass().removeAll(
                "status-pill-normal", "status-pill-info", "status-pill-warning", "status-pill-error", "status-pill-neutral");
        if (powerKw > 0.005) {
            directionBadge.setText(String.format("▲ Charging +%.2f kW", powerKw));
            directionBadge.getStyleClass().add("status-pill-normal");
            startPulse(directionBadge);
        } else if (powerKw < -0.005) {
            directionBadge.setText(String.format("▼ Discharging %.2f kW", Math.abs(powerKw)));
            directionBadge.getStyleClass().add("status-pill-info");
            startPulse(directionBadge);
        } else {
            directionBadge.setText("● Idle 0.00 kW");
            directionBadge.getStyleClass().add("status-pill-neutral");
        }

        // Emergency badge
        emergencyBadge.setVisible(emergencyMode);
        emergencyBadge.setManaged(emergencyMode);
        reserveLine.setStroke(emergencyMode ? Color.web("#EF4444") : Color.web("#1E293B"));
        reserveMarkerLabel.setText(emergencyMode
                ? String.format("Reserve %.0f%% (Unlocked)", safeReserve)
                : String.format("Reserve %.0f%%", safeReserve));

        // Animate fill width smoothly
        double targetWidth = Math.max(0.0, (tankInnerWidth - 4.0) * (safeSoc / 100.0));
        fillRect.setFill(buildFillGradient(safeSoc, safeReserve, emergencyMode));
        animateFillWidth(targetWidth);
        updateReserveMarkerPosition();
    }

    public void setReservePreview(double reservePct, boolean emergencyMode) {
        this.reservePercent = clamp(reservePct, 10.0, 80.0);
        reserveMarkerLabel.setText(emergencyMode
                ? String.format("Reserve %.0f%% (Unlocked)", reservePercent)
                : String.format("Reserve %.0f%%", reservePercent));
        updateReserveMarkerPosition();
    }

    private void animateFillWidth(double targetWidth) {
        if (fillTimeline != null) {
            fillTimeline.stop();
        }
        fillTimeline = new Timeline(
                new KeyFrame(Duration.millis(360), new KeyValue(fillRect.widthProperty(), targetWidth))
        );
        fillTimeline.play();
    }

    private void updateFillImmediate() {
        double targetWidth = Math.max(0.0, (tankInnerWidth - 4.0) * (currentSocPercent / 100.0));
        fillRect.setWidth(targetWidth);
    }

    private void updateReserveMarkerPosition() {
        double x = 2.0 + (tankInnerWidth - 4.0) * (reservePercent / 100.0);
        reserveLine.setStartX(x);
        reserveLine.setEndX(x);

        double approxLabelW = 82.0;
        double labelX = clamp(x - approxLabelW / 2.0, 0.0, Math.max(0.0, tankInnerWidth - approxLabelW));
        reserveMarkerLabel.setLayoutX(labelX);
    }

    private LinearGradient buildFillGradient(double soc, double reserve, boolean emergency) {
        Color start;
        Color end;
        if (soc <= 12.0 || (emergency && soc <= 20.0)) {
            start = Color.web("#F87171");
            end = Color.web("#EF4444");
        } else if (soc <= reserve + 2.0) {
            start = Color.web("#FBBF24");
            end = Color.web("#F59E0B");
        } else if (soc >= 75.0) {
            start = Color.web("#34D399");
            end = Color.web("#10B981");
        } else {
            start = Color.web("#60A5FA");
            end = Color.web("#3B82F6");
        }
        return new LinearGradient(0, 0, 1, 0, true, CycleMethod.NO_CYCLE,
                new Stop(0, start), new Stop(1, end));
    }

    private void startPulse(Label target) {
        pulseTransition = new FadeTransition(Duration.millis(900), target);
        pulseTransition.setFromValue(1.0);
        pulseTransition.setToValue(0.62);
        pulseTransition.setCycleCount(FadeTransition.INDEFINITE);
        pulseTransition.setAutoReverse(true);
        pulseTransition.play();
    }

    private void stopPulse() {
        if (pulseTransition != null) {
            pulseTransition.stop();
            pulseTransition = null;
        }
        directionBadge.setOpacity(1.0);
    }

    private static double clamp(double v, double min, double max) {
        if (!Double.isFinite(v)) {
            return min;
        }
        return Math.max(min, Math.min(max, v));
    }
}
