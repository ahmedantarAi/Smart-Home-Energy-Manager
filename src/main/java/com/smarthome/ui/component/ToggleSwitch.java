package com.smarthome.ui.component;

import javafx.animation.FillTransition;
import javafx.animation.ParallelTransition;
import javafx.animation.TranslateTransition;
import javafx.beans.property.BooleanProperty;
import javafx.beans.property.SimpleBooleanProperty;
import javafx.geometry.Pos;
import javafx.scene.Cursor;
import javafx.scene.effect.DropShadow;
import javafx.scene.layout.StackPane;
import javafx.scene.paint.Color;
import javafx.scene.shape.Circle;
import javafx.scene.shape.Rectangle;
import javafx.util.Duration;

import java.util.function.Consumer;

public class ToggleSwitch extends StackPane {

    private static final double TRACK_WIDTH = 44.0;
    private static final double TRACK_HEIGHT = 24.0;
    private static final double THUMB_RADIUS = 9.0;
    private static final double OFFSET_X = 10.0;

    private static final Color COLOR_ON = Color.web("#10B981");
    private static final Color COLOR_OFF = Color.web("#CBD5E1");

    private final BooleanProperty selected = new SimpleBooleanProperty(false);
    private final Rectangle track;
    private final Circle thumb;
    private Consumer<Boolean> onToggleRequested;

    public ToggleSwitch() {
        this(false);
    }

    public ToggleSwitch(boolean initialSelected) {
        setMinSize(TRACK_WIDTH, TRACK_HEIGHT);
        setPrefSize(TRACK_WIDTH, TRACK_HEIGHT);
        setMaxSize(TRACK_WIDTH, TRACK_HEIGHT);
        setAlignment(Pos.CENTER);
        setCursor(Cursor.HAND);

        track = new Rectangle(TRACK_WIDTH, TRACK_HEIGHT);
        track.setArcWidth(TRACK_HEIGHT);
        track.setArcHeight(TRACK_HEIGHT);
        track.setFill(initialSelected ? COLOR_ON : COLOR_OFF);

        thumb = new Circle(THUMB_RADIUS, Color.WHITE);
        thumb.setEffect(new DropShadow(4, 0, 1.2, Color.rgb(15, 23, 42, 0.25)));
        thumb.setTranslateX(initialSelected ? OFFSET_X : -OFFSET_X);

        getChildren().addAll(track, thumb);
        selected.set(initialSelected);

        selected.addListener((obs, oldVal, newVal) -> animateTo(Boolean.TRUE.equals(newVal)));

        setOnMouseClicked(e -> {
            if (isDisabled()) {
                return;
            }
            boolean requestedState = !selected.get();
            if (onToggleRequested != null) {
                onToggleRequested.accept(requestedState);
            } else {
                selected.set(requestedState);
            }
        });
    }

    private void animateTo(boolean on) {
        TranslateTransition slide = new TranslateTransition(Duration.millis(170), thumb);
        slide.setToX(on ? OFFSET_X : -OFFSET_X);

        FillTransition fill = new FillTransition(Duration.millis(170), track);
        fill.setToValue(on ? COLOR_ON : COLOR_OFF);

        new ParallelTransition(slide, fill).play();
    }

    public void setSelectedImmediate(boolean on) {
        selected.set(on);
        thumb.setTranslateX(on ? OFFSET_X : -OFFSET_X);
        track.setFill(on ? COLOR_ON : COLOR_OFF);
    }

    public boolean isSelected() {
        return selected.get();
    }

    public void setSelected(boolean value) {
        selected.set(value);
    }

    public BooleanProperty selectedProperty() {
        return selected;
    }

    public void setOnToggleRequested(Consumer<Boolean> handler) {
        this.onToggleRequested = handler;
    }
}
