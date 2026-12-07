package main

import (
	"crypto/tls"
	"testing"
)

func TestNormalizeMQTTURL(t *testing.T) {
	tests := []struct {
		name string
		url  string
		want string
	}{
		{
			name: "mqtts scheme",
			url:  "mqtts://broker.example.com:8883",
			want: "ssl://broker.example.com:8883",
		},
		{
			name: "paho ssl scheme",
			url:  "ssl://broker.example.com:8883",
			want: "ssl://broker.example.com:8883",
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			got, err := normalizeMQTTURL(test.url)
			if err != nil {
				t.Fatalf("normalizeMQTTURL() error = %v", err)
			}
			if got != test.want {
				t.Fatalf("normalizeMQTTURL() = %q, want %q", got, test.want)
			}
		})
	}
}

func TestMQTTTLSConfigUsesSystemRootsWithoutClientCertificate(t *testing.T) {
	config, err := mqttTLSConfig("", "", "")
	if err != nil {
		t.Fatalf("mqttTLSConfig() error = %v", err)
	}
	if config.RootCAs == nil {
		t.Fatal("mqttTLSConfig() returned no root CA pool")
	}
	if config.MinVersion != tls.VersionTLS12 {
		t.Fatalf("mqttTLSConfig() MinVersion = %d, want TLS 1.2", config.MinVersion)
	}
	if len(config.Certificates) != 0 {
		t.Fatalf("mqttTLSConfig() configured %d client certificates, want none", len(config.Certificates))
	}
}

func TestMQTTTLSConfigRequiresClientCertificateAndKeyTogether(t *testing.T) {
	if _, err := mqttTLSConfig("", "client.crt", ""); err == nil {
		t.Fatal("mqttTLSConfig() accepted a client certificate without a key")
	}
	if _, err := mqttTLSConfig("", "", "client.key"); err == nil {
		t.Fatal("mqttTLSConfig() accepted a client key without a certificate")
	}
}
