package com.smarthome;

import com.smarthome.io.HomeFileManager;
import com.smarthome.ui.SimulationController;
import com.smarthome.ui.component.HeaderBar;
import com.smarthome.ui.component.IconFactory;
import com.smarthome.ui.component.ToastBanner;
import com.smarthome.ui.view.AnalyticsView;
import com.smarthome.ui.view.AppliancesView;
import com.smarthome.ui.view.DashboardView;
import com.smarthome.ui.view.SettingsView;
import javafx.application.Application;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.geometry.Rectangle2D;
import javafx.scene.Node;
import javafx.scene.Scene;
import javafx.scene.control.Alert;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.ScrollPane;
import javafx.scene.control.Separator;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.Priority;
import javafx.scene.layout.Region;
import javafx.scene.layout.VBox;
import javafx.scene.paint.Color;
import javafx.stage.FileChooser;
import javafx.stage.Screen;
import javafx.stage.Stage;

import java.io.File;
import java.io.IOException;
import java.util.Locale;

public class MainApp extends Application {

    private enum NavPage { DASHBOARD, APPLIANCES, ANALYTICS, SETTINGS }

    private Stage primaryStage;
    private SimulationController controller;

    private HeaderBar headerBar;
    private ToastBanner toastBanner;
    private ScrollPane contentScroll;

    private DashboardView dashboardView;
    private AppliancesView appliancesView;
    private AnalyticsView analyticsView;
    private SettingsView settingsView;

    private Button navDashboardBtn;
    private Button navAppliancesBtn;
    private Button navAnalyticsBtn;
    private Button navSettingsBtn;
    private Label railStatusLabel;
    private Label railMetricsLabel;

    private NavPage currentPage = NavPage.DASHBOARD;

    public static void launchApp(String[] args) {
        launch(args);
    }

    @Override
    public void stop() {
        // auto-save home_data.txt on every exit path
        if (controller != null) {
            controller.stop();
            controller.saveToDefaultFile();
        }
    }

    @Override
    public void start(Stage primaryStage) {
        this.primaryStage = primaryStage;
        this.controller = new SimulationController();
        this.controller.installGlobalExceptionHandler();

        BorderPane root = new BorderPane();
        root.getStyleClass().add("app-root");

        // Top HeaderBar
        headerBar = new HeaderBar();
        wireHeaderBar();
        root.setTop(headerBar);

        // Views
        dashboardView = new DashboardView(controller,
                this::handleSaveFile, this::handleLoadFile, this::handleExportSdg);
        appliancesView = new AppliancesView(controller);
        analyticsView = new AnalyticsView(controller, this::handleExportSdg);
        settingsView = new SettingsView(controller);

        // Left Navigation Rail
        VBox navRail = buildNavigationRail();
        root.setLeft(navRail);

        // Center Area: Inline ToastBanner + Responsive ScrollPane
        toastBanner = new ToastBanner();
        VBox bannerWrap = new VBox(toastBanner);
        bannerWrap.setPadding(new Insets(12, 24, 0, 24));
        toastBanner.visibleProperty().addListener((obs, oldV, visible) -> {
            bannerWrap.setVisible(visible);
            bannerWrap.setManaged(visible);
        });
        bannerWrap.setVisible(false);
        bannerWrap.setManaged(false);

        contentScroll = new ScrollPane();
        contentScroll.getStyleClass().add("main-scroll");
        contentScroll.setFitToWidth(true);
        contentScroll.setHbarPolicy(ScrollPane.ScrollBarPolicy.NEVER);
        VBox.setVgrow(contentScroll, Priority.ALWAYS);

        VBox centerBox = new VBox(bannerWrap, contentScroll);
        root.setCenter(centerBox);

        // Wire controller notifications, critical alerts, and state refresh
        controller.setNotificationListener((severity, title, msg) -> toastBanner.show(severity, title, msg));
        controller.setCriticalAlertHandler(this::showCriticalAlert);
        controller.addStateListener(this::refreshAllUi);

        navigateTo(NavPage.DASHBOARD);
        refreshAllUi();

        Rectangle2D visualBounds = Screen.getPrimary().getVisualBounds();
        double initialWidth = Math.min(1320.0, Math.max(980.0, visualBounds.getWidth() - 24.0));
        double initialHeight = Math.min(820.0, Math.max(640.0, visualBounds.getHeight() - 36.0));

        Scene scene = new Scene(root, initialWidth, initialHeight);
        var cssUrl = getClass().getResource("/styles.css");
        if (cssUrl != null) {
            scene.getStylesheets().add(cssUrl.toExternalForm());
        }

        primaryStage.setTitle("Smart Home Energy & Solar Manager — UN SDG 7");
        primaryStage.setMinWidth(980);
        primaryStage.setMinHeight(640);
        primaryStage.setScene(scene);
        primaryStage.centerOnScreen();
        primaryStage.setOnCloseRequest(e -> {
            dashboardView.dispose();
        });
        primaryStage.show();
    }

    private void wireHeaderBar() {
        headerBar.setOnWeatherSelected(controller::setWeather);
        headerBar.setOnPlay(controller::play);
        headerBar.setOnPause(controller::pause);
        headerBar.setOnStep(controller::stepOneHour);
        headerBar.setOnReset(controller::resetSimulation);
        headerBar.setOnBlackoutToggle(controller::toggleBlackout);
    }

    private VBox buildNavigationRail() {
        VBox rail = new VBox(6);
        rail.getStyleClass().add("nav-rail");

        Label viewsLbl = new Label("WORKSPACE");
        viewsLbl.getStyleClass().add("nav-section-label");

        navDashboardBtn = navButton("Dashboard", IconFactory.dashboard(16, Color.web("#475569")), NavPage.DASHBOARD);
        navAppliancesBtn = navButton("Appliances", IconFactory.appliances(16, Color.web("#475569")), NavPage.APPLIANCES);
        navAnalyticsBtn = navButton("Analytics", IconFactory.analytics(16, Color.web("#475569")), NavPage.ANALYTICS);
        navSettingsBtn = navButton("Settings", IconFactory.settings(16, Color.web("#475569")), NavPage.SETTINGS);

        Label filesLbl = new Label("FILES & REPORTS");
        filesLbl.getStyleClass().add("nav-section-label");

        Button saveBtn = actionButton("Save Home", IconFactory.save(15, Color.web("#334155")), this::handleSaveFile);
        Button loadBtn = actionButton("Load Home", IconFactory.load(15, Color.web("#334155")), this::handleLoadFile);
        Button exportBtn = actionButton("Export SDG 7", IconFactory.exportIcon(15, Color.web("#047857")), this::handleExportSdg);

        Region spacer = new Region();
        VBox.setVgrow(spacer, Priority.ALWAYS);

        // Mini live status widget at bottom of rail
        Label statusHead = new Label("SYSTEM STATUS");
        statusHead.setStyle("-fx-font-size: 10px; -fx-font-weight: bold; -fx-text-fill: #94A3B8;");
        railStatusLabel = new Label("System Normal");
        railStatusLabel.setStyle("-fx-font-size: 12.5px; -fx-font-weight: bold; -fx-text-fill: #047857;");
        railStatusLabel.setWrapText(true);
        railMetricsLabel = new Label("Load: 0.00 kW • SOC: 80%");
        railMetricsLabel.setStyle("-fx-font-size: 11px; -fx-text-fill: #64748B;");
        railMetricsLabel.setWrapText(true);

        VBox statusCard = new VBox(3, statusHead, railStatusLabel, railMetricsLabel);
        statusCard.getStyleClass().add("nav-status-card");

        rail.getChildren().addAll(
                viewsLbl,
                navDashboardBtn, navAppliancesBtn, navAnalyticsBtn, navSettingsBtn,
                new Separator(),
                filesLbl,
                saveBtn, loadBtn, exportBtn,
                spacer,
                statusCard
        );
        return rail;
    }

    private Button navButton(String text, Node icon, NavPage page) {
        Button btn = new Button(text, icon);
        btn.getStyleClass().add("nav-btn");
        btn.setMaxWidth(Double.MAX_VALUE);
        btn.setAlignment(Pos.CENTER_LEFT);
        btn.setOnAction(e -> navigateTo(page));
        return btn;
    }

    private Button actionButton(String text, Node icon, Runnable action) {
        Button btn = new Button(text, icon);
        btn.getStyleClass().add("nav-action-btn");
        btn.setMaxWidth(Double.MAX_VALUE);
        btn.setAlignment(Pos.CENTER_LEFT);
        btn.setOnAction(e -> action.run());
        return btn;
    }

    private void navigateTo(NavPage page) {
        currentPage = page;

        navDashboardBtn.getStyleClass().remove("nav-btn-active");
        navAppliancesBtn.getStyleClass().remove("nav-btn-active");
        navAnalyticsBtn.getStyleClass().remove("nav-btn-active");
        navSettingsBtn.getStyleClass().remove("nav-btn-active");

        switch (page) {
            case DASHBOARD -> {
                navDashboardBtn.getStyleClass().add("nav-btn-active");
                contentScroll.setContent(dashboardView);
                dashboardView.refresh();
            }
            case APPLIANCES -> {
                navAppliancesBtn.getStyleClass().add("nav-btn-active");
                contentScroll.setContent(appliancesView);
                appliancesView.refresh();
            }
            case ANALYTICS -> {
                navAnalyticsBtn.getStyleClass().add("nav-btn-active");
                contentScroll.setContent(analyticsView);
                analyticsView.refresh();
            }
            case SETTINGS -> {
                navSettingsBtn.getStyleClass().add("nav-btn-active");
                contentScroll.setContent(settingsView);
                settingsView.refresh();
            }
        }
        contentScroll.setVvalue(0.0);
    }

    private void refreshAllUi() {
        headerBar.setClock(controller.clockTextProperty().get(), controller.dateTextProperty().get());
        headerBar.setLocationText(controller.locationTextProperty().get());
        headerBar.setSelectedWeather(controller.weatherProperty().get());
        headerBar.setRunningState(controller.runningProperty().get());
        headerBar.setBlackoutState(controller.blackoutModeProperty().get());

        // Refresh active view (plus keep dashboard synced when visible)
        switch (currentPage) {
            case DASHBOARD -> dashboardView.refresh();
            case APPLIANCES -> appliancesView.refresh();
            case ANALYTICS -> analyticsView.refresh();
            case SETTINGS -> settingsView.refresh();
        }

        // Bottom rail mini-status
        railStatusLabel.setText(controller.statusTextProperty().get());
        String tone = controller.statusToneProperty().get();
        String color = switch (tone) {
            case "error" -> "#DC2626";
            case "warning" -> "#B45309";
            case "info" -> "#1D4ED8";
            default -> "#047857";
        };
        railStatusLabel.setStyle("-fx-font-size: 12.5px; -fx-font-weight: bold; -fx-text-fill: " + color + ";");
        railMetricsLabel.setText(String.format(Locale.US, "Load %.2f kW • SOC %.0f%%",
                controller.getSmartHome().getTotalLoadKw(),
                controller.getSmartHome().getBatteryBank().getChargePercentage()));
    }

    private void handleSaveFile() {
        FileChooser chooser = new FileChooser();
        chooser.setTitle("Save Smart Home Configuration & State");
        chooser.setInitialFileName("smart-home-save.shem");
        chooser.getExtensionFilters().addAll(
                new FileChooser.ExtensionFilter("Smart Home Save Files (*.shem, *.txt)", "*.shem", "*.txt"),
                new FileChooser.ExtensionFilter("All Files", "*.*")
        );
        File file = chooser.showSaveDialog(primaryStage);
        if (file != null) {
            controller.saveHomeState(file);
        }
    }

    private void handleLoadFile() {
        FileChooser chooser = new FileChooser();
        chooser.setTitle("Load Smart Home Configuration & State");
        chooser.getExtensionFilters().addAll(
                new FileChooser.ExtensionFilter("Smart Home Save Files (*.shem, *.txt)", "*.shem", "*.txt"),
                new FileChooser.ExtensionFilter("All Files", "*.*")
        );
        File file = chooser.showOpenDialog(primaryStage);
        if (file != null) {
            controller.loadHomeState(file);
        }
    }

    private void handleExportSdg() {
        FileChooser chooser = new FileChooser();
        chooser.setTitle("Export UN SDG 7 Energy & Savings Report");
        chooser.setInitialFileName("sdg7-energy-report.txt");
        chooser.getExtensionFilters().addAll(
                new FileChooser.ExtensionFilter("Text Reports (*.txt)", "*.txt"),
                new FileChooser.ExtensionFilter("All Files", "*.*")
        );
        File file = chooser.showSaveDialog(primaryStage);
        if (file != null) {
            controller.exportSdgReport(file);
        }
    }

    private void showCriticalAlert(String headerText, String contentText) {
        Alert alert = new Alert(Alert.AlertType.WARNING);
        alert.initOwner(primaryStage);
        alert.setTitle("Smart Home Protection Alert");
        alert.setHeaderText(headerText);
        alert.setContentText(contentText);
        alert.showAndWait();
    }
}
