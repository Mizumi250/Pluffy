package backend

import (
	"encoding/base64"
	"strings"
	"testing"
)

func TestNotificationMailBodyRendersHTMLAndEscapesMessage(t *testing.T) {
	template := `<p>Hello!</p><p>{{message}}</p><a href="/">Review</a>`
	definition := &realtimeSection{
		values: map[string]string{
			"mail_body_format": "html",
			"toMail_body":      base64.StdEncoding.EncodeToString([]byte(template)),
		},
	}

	got, err := notificationMailBody(definition, `<daily & "summary">`)
	if err != nil {
		t.Fatal(err)
	}
	if want := `<p>Hello!</p><p>&lt;daily &amp; &#34;summary&#34;&gt;</p><a href="/">Review</a>`; got != want {
		t.Fatalf("notification mail body = %q, want %q", got, want)
	}
}

func TestNotificationMailBodyRejectsMalformedConfiguredBody(t *testing.T) {
	definition := &realtimeSection{
		values: map[string]string{
			"mail_body_format": "html",
			"toMail_body":      "not-base64!",
		},
	}
	if _, err := notificationMailBody(definition, "message"); err == nil || !strings.Contains(err.Error(), "decode HTML mail body") {
		t.Fatalf("expected a decode error, got %v", err)
	}
}
