/*
The injection server.

Listens to telemetry data from MQTT broker and stores them in the database.
*/
package main

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"fmt"
	"log"
	"net/url"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	mqtt "github.com/eclipse/paho.mqtt.golang"
	"github.com/jackc/pgx/v5/pgxpool"
)

const telemetryTopic = "machines/curing/telemetry"

// main starts the telemetry ingestion service: it loads configuration, connects
// to PostgreSQL and MQTT, subscribes to curing telemetry, and shuts down gracefully on termination.
func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	databaseURL := envOrDefault(
		"DATABASE_URL",
		"postgresql://postgres:postgres@localhost:5434/fs-template",
	)
	// mqttURL := envOrDefault("MQTT_URL", "ssl://127.0.0.1:8883")
	mqttURL := "ssl://broker.freemqtt.com:8883"
	mqttURL, err := normalizeMQTTURL(mqttURL)
	if err != nil {
		log.Fatalf("configure MQTT URL: %v", err)
	}

	pool, err := pgxpool.New(ctx, databaseURL)
	if err != nil {
		log.Fatalf("create PostgreSQL connection pool: %v", err)
	}
	defer pool.Close()
	if err := pool.Ping(ctx); err != nil {
		log.Fatalf("connect to PostgreSQL: %v", err)
	}

	// Configure the MQTT client to reconnect automatically and identify this server instance.
	options := mqtt.NewClientOptions().
		AddBroker(mqttURL).
		SetClientID("injection-server-" + strconv.Itoa(os.Getpid())).
		SetAutoReconnect(true).SetUsername("freemqtt").SetPassword("public")
	tlsConfig, err := mqttTLSConfig(
		envOrDefault("MQTT_CA_CERT", "./cert/ca.crt"),
		envOrDefault("MQTT_CLIENT_CERT", "./cert/client.crt"),
		envOrDefault("MQTT_CLIENT_KEY", "./cert/client.key"),
	)
	if err != nil {
		log.Fatalf("configure MQTT TLS: %v", err)
	}
	options.SetTLSConfig(tlsConfig)
	options.SetOnConnectHandler(func(client mqtt.Client) {
		// Subscribe when connected because the broker connection can be established or restored.
		token := client.Subscribe(telemetryTopic, 1, func(_ mqtt.Client, message mqtt.Message) {
			log.Printf("received MQTT telemetry: %v", string(message.Payload()))
			if err := insertTelemetry(ctx, pool, message.Payload()); err != nil {
				log.Printf("store MQTT telemetry: %v", err)
			}
		})
		if !token.WaitTimeout(10 * time.Second) {
			log.Printf("timed out subscribing to %s", telemetryTopic)
			return
		}
		if err := token.Error(); err != nil {
			log.Printf("subscribe to %s: %v", telemetryTopic, err)
		}
	})

	client := mqtt.NewClient(options)
	connectToken := client.Connect()
	if !connectToken.WaitTimeout(10 * time.Second) {
		log.Fatal("timed out connecting to MQTT broker")
	}
	if err := connectToken.Error(); err != nil {
		log.Fatalf("connect to MQTT broker: %v", err)
	}
	log.Printf("listening for MQTT telemetry on %s", telemetryTopic)

	<-ctx.Done()
	client.Disconnect(250)
}

// envOrDefault returns an environment variable when set, otherwise fallback.
func envOrDefault(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

func normalizeMQTTURL(rawURL string) (string, error) {
	parsedURL, err := url.Parse(rawURL)
	if err != nil {
		return "", fmt.Errorf("parse MQTT URL %q: %w", rawURL, err)
	}
	if parsedURL.Scheme == "mqtts" {
		parsedURL.Scheme = "ssl"
	}
	return parsedURL.String(), nil
}

func mqttTLSConfig(caCertPath, clientCertPath, clientKeyPath string) (*tls.Config, error) {
	caPool, err := x509.SystemCertPool()
	if err != nil {
		return nil, fmt.Errorf("load system CA certificates: %w", err)
	}
	if caPool == nil {
		caPool = x509.NewCertPool()
	}

	if caCertPath != "" {
		caCert, err := os.ReadFile(caCertPath)
		if err != nil {
			return nil, fmt.Errorf("read CA certificate %q: %w", caCertPath, err)
		}
		if !caPool.AppendCertsFromPEM(caCert) {
			return nil, fmt.Errorf("parse CA certificate %q", caCertPath)
		}
	}

	if (clientCertPath == "") != (clientKeyPath == "") {
		return nil, fmt.Errorf("MQTT client certificate and key must be configured together")
	}

	var clientCerts []tls.Certificate
	if clientCertPath != "" {
		clientCert, err := tls.LoadX509KeyPair(clientCertPath, clientKeyPath)
		if err != nil {
			return nil, fmt.Errorf(
				"load MQTT client certificate %q and key %q: %w",
				clientCertPath,
				clientKeyPath,
				err,
			)
		}
		clientCerts = []tls.Certificate{clientCert}
	}

	return &tls.Config{
		RootCAs:      caPool,
		Certificates: clientCerts,
		MinVersion:   tls.VersionTLS12,
	}, nil
}

// insertTelemetry decodes an MQTT payload and inserts it into PostgreSQL.
func insertTelemetry(ctx context.Context, pool *pgxpool.Pool, payload []byte) error {
	var telemetry CuringTelemetry
	if err := json.Unmarshal(payload, &telemetry); err != nil {
		return fmt.Errorf("decode telemetry payload: %w", err)
	}
	var fields map[string]json.RawMessage
	if err := json.Unmarshal(payload, &fields); err != nil {
		return fmt.Errorf("decode telemetry fields: %w", err)
	}
	if telemetry.MachineID == "" || telemetry.Timestamp.IsZero() {
		return fmt.Errorf("telemetry must include machineId and timestamp")
	}
	deriveMissingAnalytics(&telemetry, fields)

	writeCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	_, err := pool.Exec(writeCtx, `
		INSERT INTO "karan-cloudworx"."CuringTelemetry" (
			"timestamp", "machineId", "cycleTimeSeconds", "cycleCount", "cycleActive",
			"mouldTopTemperatureC", "mouldBottomTemperatureC", "bladderTemperatureC",
			"steamPressureBar", "bladderPressureBar", "hydraulicOilTemperatureC",
			"clampForceKn", "doorInterlockClosed", "alarmCode", "cycleTimeMs",
			"cycleTimeVariationPercent", "alert", "rootCause", "oeePercent",
			"machineHealthPercent", "temperatureC", "pressureBar", "packetLossPercent",
			"connectionState"
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
			$13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24
		)
	`,
		telemetry.Timestamp,
		telemetry.MachineID,
		telemetry.CycleTimeSeconds,
		telemetry.CycleCount,
		telemetry.CycleActive,
		telemetry.MouldTopTemperatureC,
		telemetry.MouldBottomTemperatureC,
		telemetry.BladderTemperatureC,
		telemetry.SteamPressureBar,
		telemetry.BladderPressureBar,
		telemetry.HydraulicOilTemperatureC,
		telemetry.ClampForceKn,
		telemetry.DoorInterlockClosed,
		telemetry.AlarmCode,
		telemetry.CycleTimeMs,
		telemetry.CycleTimeVariationPercent,
		telemetry.Alert,
		telemetry.RootCause,
		telemetry.OEEPercent,
		telemetry.MachineHealthPercent,
		telemetry.TemperatureC,
		telemetry.PressureBar,
		telemetry.PacketLossPercent,
		telemetry.ConnectionState,
	)
	if err != nil {
		return fmt.Errorf("insert telemetry row: %w", err)
	}
	return nil
}
