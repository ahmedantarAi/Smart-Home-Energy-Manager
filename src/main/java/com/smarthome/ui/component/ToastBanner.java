package com.smarthome.ui.component;

import javafx.animation.FadeTransition;
import javafx.animation.PauseTransition;
import javafx.geometry.Pos;
import javafx.scene.Node;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.util.Duration;

public class ToastBanner extends HBox {

    public enum Severity {
        INFO("toast-info", Color.web("#2563EB")),
        SUCCESS("toast-success", Color.web("#059669")),
        WARNING("toast-warning", Color.web("#D97706")),
        ERROR("toast-error", Color.web("#DC2626"));

        final String styleClass;
        final Color iconColor;

        Severity(String styleClass, Color iconColor) {
            this.styleClass = styleClass;
            this.iconColor = iconColor;
        }
    }

    private final Label titleLabel;
    private final Label messageLabel;
    private final HBox iconSlot;
    private PauseTransition autoHideTimer;

    public ToastBanner() {
        getStyleClass().addAll("toast-banner", "toast-info");
        setAlignment(Pos.CENTER_LEFT);
        setSpacing(12);
        setVisible(false);
        setManaged(false);

        iconSlot = new HBox();
        iconSlot.setAlignment(Pos.CENTER);

        titleLabel = new Label();
        titleLabel.getStyleClass().add("toast-title");

        messageLabel = new Label();
        messageLabel.getStyleClass().add("toast-message");
        messageLabel.setWrapText(true);

        VBox textCol = new VBox(2, titleLabel, messageLabel);
        HBox.setHgrow(textCol, Priority.ALWAYS);

        Button closeBtn = new Button();
        closeBtn.setGraphic(IconFactory.close(14, Color.web("#64748B")));
        closeBtn.getStyleClass().add("btn-icon-ghost");
        closeBtn.setOnAction(e -> hideBanner());

        getChildren().addAll(iconSlot, textCol, closeBtn);
    }

    public void show(Severity severity, String title, String message) {
        if (autoHideTimer != null) {
            autoHideTimer.stop();
        }

        getStyleClass().removeAll("toast-info", "toast-success", "toast-warning", "toast-error");
        getStyleClass().add(severity.styleClass);

        Node icon = switch (severity) {
            case SUCCESS -> IconFactory.check(18, severity.iconColor);
            case WARNING, ERROR -> IconFactory.warning(18, severity.iconColor);
            case INFO -> IconFactory.shield(18, severity.iconColor);
        };
        iconSlot.getChildren().setAll(icon);

        titleLabel.setText(title == null ? "" : title);
        messageLabel.setText(message == null ? "" : message);

        setManaged(true);
        setVisible(true);
        setOpacity(0.0);

        FadeTransition fadeIn = new FadeTransition(Duration.millis(200), this);
        fadeIn.setFromValue(0.0);
        fadeIn.setToValue(1.0);
        fadeIn.play();

        // Keep ERROR messages visible until dismissed or replaced; auto-hide INFO/SUCCESS/WARNING
        if (severity != Severity.ERROR) {
            double seconds = (severity == Severity.WARNING) ? 9.0 : 6.0;
            autoHideTimer = new PauseTransition(Duration.seconds(seconds));
            autoHideTimer.setOnFinished(ev -> hideBanner());
            autoHideTimer.play();
        }
    }

    public void hideBanner() {
        if (autoHideTimer != null) {
            autoHideTimer.stop();
        }
        setVisible(false);
        setManaged(false);
    }
}
