package com.smarthome.ui.component;

import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Label;
import javafx.scene.control.ProgressBar;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;

public class KpiCard extends VBox {

    public enum Accent {
        GREEN("kpi-badge-green", null),
        SOLAR("kpi-badge-solar", "kpi-progress-solar"),
        BATTERY("kpi-badge-battery", "kpi-progress-battery"),
        GRID("kpi-badge-grid", "kpi-progress-grid"),
        RED("kpi-badge-red", null);

        final String badgeClass;
        final String progressClass;

        Accent(String badgeClass, String progressClass) {
            this.badgeClass = badgeClass;
            this.progressClass = progressClass;
        }
    }

    private final Label titleLabel;
    private final Label valueLabel;
    private final Label subtitleLabel;
    private final ProgressBar progressBar;

    public KpiCard(String title, Node icon, Accent accent, boolean showProgressBar) {
        getStyleClass().add("kpi-card");
        setSpacing(10);
        setFillWidth(true);

        titleLabel = new Label(title);
        titleLabel.getStyleClass().add("kpi-title");

        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);

        StackPane iconBadge = new StackPane(icon);
        iconBadge.getStyleClass().addAll("kpi-icon-badge", accent.badgeClass);

        HBox topRow = new HBox(8, titleLabel, spacer, iconBadge);
        topRow.setAlignment(Pos.CENTER_LEFT);

        valueLabel = new Label("0.0");
        valueLabel.getStyleClass().add("kpi-value");

        subtitleLabel = new Label("");
        subtitleLabel.getStyleClass().add("kpi-subtitle");
        subtitleLabel.setWrapText(true);

        getChildren().addAll(topRow, valueLabel, subtitleLabel);

        if (showProgressBar) {
            progressBar = new ProgressBar(0.0);
            progressBar.setMaxWidth(Double.MAX_VALUE);
            progressBar.getStyleClass().add("kpi-progress-bar");
            if (accent.progressClass != null) {
                progressBar.getStyleClass().add(accent.progressClass);
            }
            getChildren().add(progressBar);
        } else {
            progressBar = null;
        }
    }

    public void setValue(String value) {
        valueLabel.setText(value);
    }

    public void setSubtitle(String subtitle) {
        subtitleLabel.setText(subtitle);
    }

    public void setProgress(double fraction) {
        if (progressBar != null) {
            double clamped = Math.max(0.0, Math.min(1.0, Double.isFinite(fraction) ? fraction : 0.0));
            progressBar.setProgress(clamped);
        }
    }

    public Label getValueLabel() {
        return valueLabel;
    }

    public Label getSubtitleLabel() {
        return subtitleLabel;
    }
}
