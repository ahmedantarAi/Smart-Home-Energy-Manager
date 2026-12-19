package com.smarthome.ui.component;

import com.smarthome.model.Weather;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.Tooltip;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;

import java.util.function.Consumer;

public class HeaderBar extends HBox {

    private final Label clockTimeLabel;
    private final Label clockDateLabel;
    private final Label locationBadge;
    private final Tooltip locationTooltip;

    private final Button sunnyBtn;
    private final Button cloudyBtn;
    private final Button rainyBtn;

    private final Button playBtn;
    private final Button pauseBtn;
    private final Button stepBtn;
    private final Button resetBtn;
    private final Button blackoutBtn;

    private Consumer<String> onWeatherSelected;
    private Runnable onPlay;
    private Runnable onPause;
    private Runnable onStep;
    private Runnable onReset;
    private Runnable onBlackoutToggle;

    public HeaderBar() {
        getStyleClass().add("header-bar");
        setAlignment(Pos.CENTER_LEFT);
        setSpacing(10);

        // Brand Identity + SDG 7 badge
        StackPane brandIcon = new StackPane(IconFactory.leaf(18, Color.WHITE));
        brandIcon.getStyleClass().add("brand-icon-wrap");

        Label title = new Label("Smart Home Energy");
        title.getStyleClass().add("brand-title");
        title.setMinWidth(Region.USE_PREF_SIZE);

        Label subtitle = new Label("Solar & Storage");
        subtitle.getStyleClass().add("brand-subtitle");
        subtitle.setMinWidth(Region.USE_PREF_SIZE);

        VBox titleBox = new VBox(0, title, subtitle);
        titleBox.setMinWidth(Region.USE_PREF_SIZE);

        Label sdgText = new Label("SDG 7");
        sdgText.getStyleClass().add("sdg-pill-label");
        sdgText.setMinWidth(Region.USE_PREF_SIZE);
        HBox sdgPill = new HBox(4, IconFactory.sun(12, Color.web("#059669")), sdgText);
        sdgPill.getStyleClass().add("sdg-pill");
        sdgPill.setAlignment(Pos.CENTER);
        sdgPill.setMinWidth(Region.USE_PREF_SIZE);
        Tooltip.install(sdgPill, new Tooltip("UN SDG 7: Affordable and Clean Energy — Residential Solar & Storage Analytics"));

        HBox brandGroup = new HBox(8, brandIcon, titleBox, sdgPill);
        brandGroup.setAlignment(Pos.CENTER_LEFT);
        brandGroup.setMinWidth(Region.USE_PREF_SIZE);

        // Simulated Clock & Date + Location pill
        clockTimeLabel = new Label("06:00");
        clockTimeLabel.getStyleClass().add("clock-time");
        clockTimeLabel.setMinWidth(Region.USE_PREF_SIZE);

        clockDateLabel = new Label("2026-06-15 • 0h");
        clockDateLabel.getStyleClass().add("clock-date");
        clockDateLabel.setMinWidth(Region.USE_PREF_SIZE);

        VBox clockBox = new VBox(0, clockTimeLabel, clockDateLabel);
        clockBox.getStyleClass().add("clock-pill");
        clockBox.setAlignment(Pos.CENTER_LEFT);
        clockBox.setMinWidth(Region.USE_PREF_SIZE);

        locationBadge = new Label("Cairo");
        locationBadge.getStyleClass().add("location-pill");
        locationBadge.setMinWidth(Region.USE_PREF_SIZE);
        locationTooltip = new Tooltip("Cairo (Greater Cairo)");
        locationBadge.setTooltip(locationTooltip);

        // Segmented Weather Selector
        sunnyBtn = createWeatherButton("Sunny", IconFactory.sun(13, Color.web("#D97706")), Weather.SUNNY);
        cloudyBtn = createWeatherButton("Cloudy", IconFactory.cloud(13, Color.web("#475569")), Weather.CLOUDY);
        rainyBtn = createWeatherButton("Rainy", IconFactory.rain(13, Color.web("#2563EB")), Weather.RAINY);

        HBox weatherSegment = new HBox(2, sunnyBtn, cloudyBtn, rainyBtn);
        weatherSegment.getStyleClass().add("segmented-control");
        weatherSegment.setAlignment(Pos.CENTER);
        weatherSegment.setMinWidth(Region.USE_PREF_SIZE);

        Region spacer = new Region();
        HBox.setHgrow(spacer, Priority.ALWAYS);

        // Simulation Transport Controls
        playBtn = new Button("Play", IconFactory.play(11, Color.WHITE));
        playBtn.getStyleClass().addAll("btn-primary", "header-btn");
        playBtn.setMinWidth(Region.USE_PREF_SIZE);
        playBtn.setTooltip(new Tooltip("Run hourly simulation automatically"));
        playBtn.setOnAction(e -> {
            if (onPlay != null) {
                onPlay.run();
            }
        });

        pauseBtn = new Button("Pause", IconFactory.pause(11, Color.web("#334155")));
        pauseBtn.getStyleClass().addAll("btn-secondary", "header-btn");
        pauseBtn.setMinWidth(Region.USE_PREF_SIZE);
        pauseBtn.setTooltip(new Tooltip("Pause simulation & freeze energy flow"));
        pauseBtn.setOnAction(e -> {
            if (onPause != null) {
                onPause.run();
            }
        });

        stepBtn = new Button("+1h", IconFactory.step(11, Color.web("#334155")));
        stepBtn.getStyleClass().addAll("btn-secondary", "header-btn");
        stepBtn.setMinWidth(Region.USE_PREF_SIZE);
        stepBtn.setTooltip(new Tooltip("Advance simulation by exactly 1 hour"));
        stepBtn.setOnAction(e -> {
            if (onStep != null) {
                onStep.run();
            }
        });

        resetBtn = new Button("", IconFactory.reset(13, Color.web("#475569")));
        resetBtn.getStyleClass().addAll("btn-secondary", "header-btn");
        resetBtn.setMinWidth(Region.USE_PREF_SIZE);
        resetBtn.setTooltip(new Tooltip("Reset simulation to starting state"));
        resetBtn.setOnAction(e -> {
            if (onReset != null) {
                onReset.run();
            }
        });

        // Prominent Blackout Toggle
        blackoutBtn = new Button("Power Cut", IconFactory.warning(13, Color.web("#DC2626")));
        blackoutBtn.getStyleClass().addAll("btn-blackout", "header-btn");
        blackoutBtn.setMinWidth(Region.USE_PREF_SIZE);
        blackoutBtn.setTooltip(new Tooltip("Simulate grid power cut (auto-sheds non-critical appliances & unlocks battery reserve)"));
        blackoutBtn.setOnAction(e -> {
            if (onBlackoutToggle != null) {
                onBlackoutToggle.run();
            }
        });

        HBox transport = new HBox(6, playBtn, pauseBtn, stepBtn, resetBtn, blackoutBtn);
        transport.setAlignment(Pos.CENTER_RIGHT);
        transport.setMinWidth(Region.USE_PREF_SIZE);

        getChildren().addAll(brandGroup, clockBox, locationBadge, weatherSegment, spacer, transport);

        setSelectedWeather(Weather.SUNNY);
        setRunningState(false);
        setBlackoutState(false);
    }

    private Button createWeatherButton(String label, javafx.scene.Node icon, String weather) {
        Button btn = new Button(label, icon);
        btn.getStyleClass().add("weather-btn");
        btn.setMinWidth(Region.USE_PREF_SIZE);
        btn.setOnAction(e -> fireWeather(weather));
        return btn;
    }

    private void fireWeather(String w) {
        if (onWeatherSelected != null) {
            onWeatherSelected.accept(w);
        }
    }

    public void setClock(String timeText, String dateAndHoursText) {
        clockTimeLabel.setText(timeText);
        // Keep header clock date compact while showing exact date + simulated hours
        String compact = dateAndHoursText == null ? "" : dateAndHoursText.replace(" simulated", "");
        clockDateLabel.setText(compact);
    }

    public void setLocationText(String locationName) {
        String full = (locationName == null || locationName.isBlank()) ? "Cairo" : locationName.trim();
        locationBadge.setText(extractShortCity(full));
        locationTooltip.setText("Solar Profile: " + full);
    }

    private static String extractShortCity(String full) {
        int paren = full.indexOf('(');
        String base = (paren > 0) ? full.substring(0, paren).trim() : full;
        int comma = base.indexOf(',');
        if (comma > 0) {
            base = base.substring(0, comma).trim();
        }
        if ("Custom Location".equalsIgnoreCase(base)) {
            return "Custom";
        }
        return base.isEmpty() ? full : base;
    }

    public void setSelectedWeather(String weather) {
        sunnyBtn.getStyleClass().removeAll("weather-btn-active-sunny");
        cloudyBtn.getStyleClass().removeAll("weather-btn-active-cloudy");
        rainyBtn.getStyleClass().removeAll("weather-btn-active-rainy");

        if (Weather.SUNNY.equals(weather)) {
            sunnyBtn.getStyleClass().add("weather-btn-active-sunny");
        } else if (Weather.CLOUDY.equals(weather)) {
            cloudyBtn.getStyleClass().add("weather-btn-active-cloudy");
        } else if (Weather.RAINY.equals(weather)) {
            rainyBtn.getStyleClass().add("weather-btn-active-rainy");
        }
    }

    public void setRunningState(boolean running) {
        playBtn.setDisable(running);
        pauseBtn.setDisable(!running);
    }

    public void setBlackoutState(boolean blackoutActive) {
        getStyleClass().remove("header-bar-blackout");
        blackoutBtn.getStyleClass().removeAll("btn-blackout", "btn-blackout-active");

        if (blackoutActive) {
            getStyleClass().add("header-bar-blackout");
            blackoutBtn.getStyleClass().add("btn-blackout-active");
            blackoutBtn.setText("Blackout Active");
            blackoutBtn.setGraphic(IconFactory.warning(13, Color.WHITE));
            blackoutBtn.setTooltip(new Tooltip("Click to restore national grid power"));
        } else {
            blackoutBtn.getStyleClass().add("btn-blackout");
            blackoutBtn.setText("Power Cut");
            blackoutBtn.setGraphic(IconFactory.warning(13, Color.web("#DC2626")));
            blackoutBtn.setTooltip(new Tooltip("Simulate grid power cut (auto-sheds non-critical appliances & unlocks battery reserve)"));
        }
    }

    public void setOnWeatherSelected(Consumer<String> onWeatherSelected) {
        this.onWeatherSelected = onWeatherSelected;
    }

    public void setOnPlay(Runnable onPlay) {
        this.onPlay = onPlay;
    }

    public void setOnPause(Runnable onPause) {
        this.onPause = onPause;
    }

    public void setOnStep(Runnable onStep) {
        this.onStep = onStep;
    }

    public void setOnReset(Runnable onReset) {
        this.onReset = onReset;
    }

    public void setOnBlackoutToggle(Runnable onBlackoutToggle) {
        this.onBlackoutToggle = onBlackoutToggle;
    }
}
