package com.smarthome.ui.component;

import javafx.animation.Animation;
import javafx.animation.Interpolator;
import javafx.animation.PathTransition;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Group;
import javafx.scene.Node;
import javafx.scene.control.Label;
import javafx.scene.effect.DropShadow;
import javafx.scene.layout.HBox;
import javafx.scene.layout.Pane;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.scene.shape.Circle;
import javafx.scene.shape.CubicCurveTo;
import javafx.scene.shape.Line;
import javafx.scene.shape.MoveTo;
import javafx.scene.shape.Path;
import javafx.scene.shape.Rectangle;
import javafx.scene.shape.StrokeLineCap;
import javafx.util.Duration;

import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

public class EnergyFlowVisualizer extends StackPane {

    public enum Route {
        SOLAR_TO_HOME(Color.web("#F59E0B"), "flow-chip-solar"),
        SOLAR_TO_BATTERY(Color.web("#F59E0B"), "flow-chip-solar"),
        BATTERY_TO_HOME(Color.web("#3B82F6"), "flow-chip-battery"),
        GRID_TO_HOME(Color.web("#475569"), "flow-chip-grid"),
        GRID_TO_BATTERY(Color.web("#475569"), "flow-chip-grid");

        public final Color color;
        public final String chipClass;

        Route(Color color, String chipClass) {
            this.color = color;
            this.chipClass = chipClass;
        }
    }

    private static final double NODE_WIDTH = 166.0;
    private static final double NODE_HEIGHT = 96.0;
    private static final double CANVAS_HEIGHT = 336.0;
    private static final double MIN_FLOW_KW = 1e-4;

    private final Pane canvas;
    private final Group tracksLayer;
    private final Group particlesLayer;
    private final Group chipsLayer;

    // Four rich node cards
    private final VBox solarCard;
    private final Label solarKwLabel;
    private final Label solarSubLabel;

    private final VBox homeCard;
    private final Label homeKwLabel;
    private final Label homeSubLabel;

    private final VBox batteryCard;
    private final Label batteryKwLabel;
    private final Label batterySubLabel;

    private final StackPane gridCardContainer;
    private final VBox gridCard;
    private final Label gridKwLabel;
    private final Label gridSubLabel;
    private final Label gridOfflineBadge;
    private final Group gridCrossOverlay;

    private final Map<Route, Path> routePaths = new EnumMap<>(Route.class);
    private final Map<Route, Label> routeChips = new EnumMap<>(Route.class);
    private final Map<Route, List<PathTransition>> routeTransitions = new EnumMap<>(Route.class);
    private final Map<Route, List<Circle>> routeParticles = new EnumMap<>(Route.class);

    // Current state cache so resize redraws accurately
    private final Map<Route, Double> lastFlowsKw = new EnumMap<>(Route.class);
    private final Map<Route, Double> lastDurationsSec = new EnumMap<>(Route.class);
    private boolean lastPaused = false;
    private boolean lastBlackout = false;

    public EnergyFlowVisualizer() {
        getStyleClass().add("flow-canvas");
        setMinHeight(CANVAS_HEIGHT);
        setPrefHeight(CANVAS_HEIGHT);
        setMaxHeight(CANVAS_HEIGHT);
        setMinWidth(400);

        canvas = new Pane();
        canvas.setMinWidth(0);
        canvas.setPrefHeight(CANVAS_HEIGHT);
        canvas.setMinHeight(CANVAS_HEIGHT);

        Rectangle canvasClip = new Rectangle();
        canvasClip.widthProperty().bind(canvas.widthProperty());
        canvasClip.heightProperty().bind(canvas.heightProperty());
        canvas.setClip(canvasClip);

        tracksLayer = new Group();
        particlesLayer = new Group();
        chipsLayer = new Group();

        // Build 4 rich visual node cards
        solarKwLabel = new Label("0.00 kW");
        solarSubLabel = new Label("Sunny • Peak 4.0 kWp");
        solarCard = buildNodeCard("Solar Panels", solarKwLabel, solarSubLabel,
                IconFactory.sun(20, Color.web("#D97706")), "kpi-badge-solar", "flow-node-solar");

        homeKwLabel = new Label("0.00 kW");
        homeSubLabel = new Label("0 appliances active");
        homeCard = buildNodeCard("Smart Home", homeKwLabel, homeSubLabel,
                IconFactory.home(20, Color.web("#059669")), "kpi-badge-green", "flow-node-home");

        batteryKwLabel = new Label("80.0%");
        batterySubLabel = new Label("Standby • 6.40 kWh");
        batteryCard = buildNodeCard("Battery Bank", batteryKwLabel, batterySubLabel,
                IconFactory.battery(20, Color.web("#2563EB")), "kpi-badge-battery", "flow-node-battery");

        gridKwLabel = new Label("0.00 kW");
        gridSubLabel = new Label("Online • Cap 8.0 kW");
        gridCard = buildNodeCard("National Grid", gridKwLabel, gridSubLabel,
                IconFactory.grid(19, Color.web("#334155")), "kpi-badge-grid", "flow-node-grid");

        gridOfflineBadge = new Label("GRID OFFLINE");
        gridOfflineBadge.setStyle(
                "-fx-background-color: #EF4444; -fx-text-fill: #FFFFFF; -fx-font-size: 9.5px; " +
                "-fx-font-weight: bold; -fx-background-radius: 10px; -fx-padding: 2 7 2 7;");
        gridOfflineBadge.setVisible(false);

        // Red diagonal cross lines rendered over Grid card during blackout
        Line slash1 = new Line(14, 14, NODE_WIDTH - 14, NODE_HEIGHT - 14);
        slash1.setStroke(Color.rgb(239, 68, 68, 0.35));
        slash1.setStrokeWidth(3.0);
        slash1.setStrokeLineCap(StrokeLineCap.ROUND);
        Line slash2 = new Line(NODE_WIDTH - 14, 14, 14, NODE_HEIGHT - 14);
        slash2.setStroke(Color.rgb(239, 68, 68, 0.35));
        slash2.setStrokeWidth(3.0);
        slash2.setStrokeLineCap(StrokeLineCap.ROUND);
        gridCrossOverlay = new Group(slash1, slash2);
        gridCrossOverlay.setMouseTransparent(true);
        gridCrossOverlay.setVisible(false);

        gridCardContainer = new StackPane(gridCard, gridCrossOverlay, gridOfflineBadge);
        StackPane.setAlignment(gridOfflineBadge, Pos.TOP_RIGHT);
        StackPane.setMargin(gridOfflineBadge, new Insets(-8, 8, 0, 0));
        gridCardContainer.setPrefSize(NODE_WIDTH, NODE_HEIGHT);
        gridCardContainer.setMaxSize(NODE_WIDTH, NODE_HEIGHT);

        // Initialize route tracks & chips
        for (Route r : Route.values()) {
            Path track = new Path();
            track.setFill(Color.TRANSPARENT);
            track.setStrokeWidth(3.0);
            track.setStrokeLineCap(StrokeLineCap.ROUND);
            track.setStroke(Color.web("#E2E8F0"));
            routePaths.put(r, track);
            tracksLayer.getChildren().add(track);

            Label chip = new Label();
            chip.getStyleClass().addAll("flow-chip", r.chipClass);
            chip.setVisible(false);
            routeChips.put(r, chip);
            chipsLayer.getChildren().add(chip);

            routeTransitions.put(r, new ArrayList<>());
            routeParticles.put(r, new ArrayList<>());
            lastFlowsKw.put(r, 0.0);
            lastDurationsSec.put(r, 2.0);
        }

        canvas.getChildren().addAll(
                tracksLayer, particlesLayer, chipsLayer,
                solarCard, homeCard, batteryCard, gridCardContainer);

        getChildren().add(canvas);

        canvas.widthProperty().addListener((obs, oldW, newW) -> {
            if (newW.doubleValue() > 100) {
                layoutNodesAndPaths(newW.doubleValue());
                rebuildAnimations();
            }
        });
    }

    private VBox buildNodeCard(String title,
                               Label kwLabel,
                               Label subLabel,
                               Node icon,
                               String badgeClass,
                               String nodeAccentClass) {
        VBox card = new VBox(4);
        card.getStyleClass().addAll("flow-node-card", nodeAccentClass);
        card.setPrefSize(NODE_WIDTH, NODE_HEIGHT);
        card.setMinSize(NODE_WIDTH, NODE_HEIGHT);
        card.setMaxSize(NODE_WIDTH, NODE_HEIGHT);
        card.setAlignment(Pos.CENTER_LEFT);

        StackPane iconWrap = new StackPane(icon);
        iconWrap.getStyleClass().addAll("kpi-icon-badge", badgeClass);
        iconWrap.setMinSize(30, 30);
        iconWrap.setPrefSize(30, 30);
        iconWrap.setMaxSize(30, 30);

        Label titleLbl = new Label(title);
        titleLbl.getStyleClass().add("flow-node-title");

        HBox header = new HBox(8, iconWrap, titleLbl);
        header.setAlignment(Pos.CENTER_LEFT);

        kwLabel.getStyleClass().add("flow-node-kw");
        subLabel.getStyleClass().add("flow-node-sub");
        subLabel.setMaxWidth(NODE_WIDTH - 24);

        card.getChildren().addAll(header, kwLabel, subLabel);
        return card;
    }

    private void layoutNodesAndPaths(double width) {
        double padX = Math.max(16.0, Math.min(36.0, width * 0.05));
        double topY = 24.0;
        double bottomY = CANVAS_HEIGHT - NODE_HEIGHT - 24.0;
        double leftX = padX;
        double rightX = Math.max(leftX + NODE_WIDTH + 86.0, width - padX - NODE_WIDTH);

        solarCard.relocate(leftX, topY);
        homeCard.relocate(rightX, topY);
        batteryCard.relocate(leftX, bottomY);
        gridCardContainer.relocate(rightX, bottomY);

        double solarRightX = leftX + NODE_WIDTH;
        double solarMidY = topY + NODE_HEIGHT * 0.5;
        double solarMidX = leftX + NODE_WIDTH * 0.5;
        double solarBottomY = topY + NODE_HEIGHT;

        double homeLeftX = rightX;
        double homeMidY = topY + NODE_HEIGHT * 0.5;
        double homeMidX = rightX + NODE_WIDTH * 0.5;
        double homeBottomY = topY + NODE_HEIGHT;

        double batMidX = leftX + NODE_WIDTH * 0.5;
        double batTopY = bottomY;
        double batRightX = leftX + NODE_WIDTH;
        double batMidY = bottomY + NODE_HEIGHT * 0.5;

        double gridLeftX = rightX;
        double gridMidX = rightX + NODE_WIDTH * 0.5;
        double gridTopY = bottomY;
        double gridMidY = bottomY + NODE_HEIGHT * 0.5;

        double midX = (solarRightX + homeLeftX) * 0.5;
        double midY = (solarBottomY + batTopY) * 0.5;

        // 1. Solar -> Home (top horizontal gentle arch)
        setCurve(Route.SOLAR_TO_HOME,
                solarRightX + 2, solarMidY,
                midX, solarMidY - 22,
                midX, homeMidY - 22,
                homeLeftX - 2, homeMidY,
                midX, solarMidY - 24);

        // 2. Solar -> Battery (left vertical gentle outward curve)
        setCurve(Route.SOLAR_TO_BATTERY,
                solarMidX, solarBottomY + 2,
                solarMidX - 18, midY,
                batMidX - 18, midY,
                batMidX, batTopY - 2,
                solarMidX - 10, midY);

        // 3. Battery -> Home (clean diagonal across the center)
        setCurve(Route.BATTERY_TO_HOME,
                batRightX + 2, batTopY + 14,
                midX - 24, midY - 12,
                midX + 24, midY + 12,
                homeLeftX - 2, homeBottomY - 14,
                midX, midY);

        // 4. Grid -> Home (right vertical gentle outward curve)
        setCurve(Route.GRID_TO_HOME,
                gridMidX, gridTopY - 2,
                gridMidX + 18, midY,
                homeMidX + 18, midY,
                homeMidX, homeBottomY + 2,
                gridMidX + 10, midY);

        // 5. Grid -> Battery (bottom horizontal gentle arch)
        setCurve(Route.GRID_TO_BATTERY,
                gridLeftX - 2, gridMidY,
                midX, gridMidY + 22,
                midX, batMidY + 22,
                batRightX + 2, batMidY,
                midX, gridMidY + 20);
    }

    private void setCurve(Route route,
                          double sx, double sy,
                          double c1x, double c1y,
                          double c2x, double c2y,
                          double ex, double ey,
                          double chipCenterX, double chipCenterY) {
        Path p = routePaths.get(route);
        p.getElements().setAll(
                new MoveTo(sx, sy),
                new CubicCurveTo(c1x, c1y, c2x, c2y, ex, ey)
        );
        Label chip = routeChips.get(route);
        chip.relocate(chipCenterX - 34, chipCenterY - 11);
    }

    public void updateFlow(String solarKwText, String solarSubText,
                           String batteryKwText, String batterySubText,
                           String homeKwText, String homeSubText,
                           String gridKwText, String gridSubText,
                           Map<Route, Double> flowsKw,
                           Map<Route, Double> durationsSec,
                           boolean paused,
                           boolean blackoutMode) {
        solarKwLabel.setText(solarKwText);
        solarSubLabel.setText(solarSubText);
        batteryKwLabel.setText(batteryKwText);
        batterySubLabel.setText(batterySubText);
        homeKwLabel.setText(homeKwText);
        homeSubLabel.setText(homeSubText);
        gridKwLabel.setText(blackoutMode ? "OFFLINE" : gridKwText);
        gridSubLabel.setText(blackoutMode ? "Power cut — grid disconnected" : gridSubText);

        // Apply Blackout styling to canvas and Grid node
        getStyleClass().remove("flow-canvas-blackout");
        gridCard.getStyleClass().remove("flow-node-offline");
        if (blackoutMode) {
            getStyleClass().add("flow-canvas-blackout");
            gridCard.getStyleClass().add("flow-node-offline");
            gridKwLabel.setStyle("-fx-text-fill: #DC2626;");
        } else {
            gridKwLabel.setStyle("");
        }
        gridOfflineBadge.setVisible(blackoutMode);
        gridCrossOverlay.setVisible(blackoutMode);

        this.lastPaused = paused;
        this.lastBlackout = blackoutMode;
        for (Route r : Route.values()) {
            double kw = flowsKw != null && flowsKw.containsKey(r) ? flowsKw.get(r) : 0.0;
            double dur = durationsSec != null && durationsSec.containsKey(r) ? durationsSec.get(r) : 2.0;
            lastFlowsKw.put(r, Double.isFinite(kw) ? Math.max(0.0, kw) : 0.0);
            lastDurationsSec.put(r, Double.isFinite(dur) ? Math.max(0.55, dur) : 2.0);
        }

        if (canvas.getWidth() > 100) {
            layoutNodesAndPaths(canvas.getWidth());
            rebuildAnimations();
        }
    }

    public void setPaused(boolean paused) {
        this.lastPaused = paused;
        for (List<PathTransition> list : routeTransitions.values()) {
            for (PathTransition pt : list) {
                if (paused) {
                    if (pt.getStatus() == Animation.Status.RUNNING) {
                        pt.pause();
                    }
                } else {
                    if (pt.getStatus() != Animation.Status.RUNNING) {
                        pt.play();
                    }
                }
            }
        }
    }

    private void rebuildAnimations() {
        // Clear existing animations & particle nodes cleanly
        for (Route r : Route.values()) {
            for (PathTransition pt : routeTransitions.get(r)) {
                pt.stop();
            }
            routeTransitions.get(r).clear();
            particlesLayer.getChildren().removeAll(routeParticles.get(r));
            routeParticles.get(r).clear();
        }

        for (Route r : Route.values()) {
            Path track = routePaths.get(r);
            Label chip = routeChips.get(r);
            double kw = lastFlowsKw.getOrDefault(r, 0.0);
            boolean isGridRoute = (r == Route.GRID_TO_HOME || r == Route.GRID_TO_BATTERY);

            if (lastBlackout && isGridRoute) {
                track.setStroke(Color.web("#FCA5A5"));
                track.setStrokeWidth(2.4);
                track.getStrokeDashArray().setAll(7.0, 6.0);
                chip.setVisible(false);
                continue;
            }

            if (kw <= MIN_FLOW_KW) {
                track.setStroke(Color.web("#E2E8F0"));
                track.setStrokeWidth(2.2);
                track.getStrokeDashArray().setAll(5.0, 5.0);
                chip.setVisible(false);
                continue;
            }

            // Active route styling
            track.setStroke(r.color.deriveColor(0, 1.0, 1.0, 0.34));
            track.setStrokeWidth(Math.min(6.0, 2.8 + kw * 0.75));
            track.getStrokeDashArray().clear();

            chip.setText(String.format("%.2f kW", kw));
            chip.setVisible(true);

            // Spawn glowing particles scaled by power magnitude
            int particleCount = computeParticleCount(kw);
            double durationSec = lastDurationsSec.getOrDefault(r, 2.0);
            double radius = Math.min(6.2, 4.2 + kw * 0.35);

            List<PathTransition> transitions = routeTransitions.get(r);
            List<Circle> particles = routeParticles.get(r);

            for (int i = 0; i < particleCount; i++) {
                Circle dot = new Circle(radius, r.color);
                dot.setStroke(Color.WHITE);
                dot.setStrokeWidth(1.5);
                dot.setEffect(new DropShadow(10, r.color));
                dot.setMouseTransparent(true);

                particlesLayer.getChildren().add(dot);
                particles.add(dot);

                PathTransition pt = new PathTransition(Duration.seconds(durationSec), track, dot);
                pt.setInterpolator(Interpolator.LINEAR);
                pt.setCycleCount(Animation.INDEFINITE);

                // Evenly stagger particles along the path
                double phase = (durationSec * i) / particleCount;
                pt.jumpTo(Duration.seconds(phase));
                if (!lastPaused) {
                    pt.play();
                } else {
                    pt.pause();
                }
                transitions.add(pt);
            }
        }
    }

    private int computeParticleCount(double kw) {
        if (kw < 0.6) {
            return 2;
        } else if (kw < 1.8) {
            return 3;
        } else if (kw < 3.5) {
            return 4;
        } else {
            return 5;
        }
    }

    public void stopAnimations() {
        for (List<PathTransition> list : routeTransitions.values()) {
            for (PathTransition pt : list) {
                pt.stop();
            }
        }
    }
}
