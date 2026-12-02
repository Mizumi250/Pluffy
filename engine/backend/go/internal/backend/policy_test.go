package backend

import (
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/pluff/pluff/engine/backend/go/internal/modulespec"
	"github.com/pluff/pluff/engine/backend/go/internal/rt"
)

func TestGoPolicyAcceptsFullFunctionBodies(t *testing.T) {
	body := `if user != nil && user.Role == "admin" {
	return true
}
if item["status"] == "archived" {
	return false
}
return true`
	encoded := base64.StdEncoding.EncodeToString([]byte(body))
	if !validGoPolicySnippet(encoded) {
		t.Fatal("expected a valid Go policy body with statements and user/item context")
	}
	runtime := testGoSnippetRuntime("policy:update", body)
	allowed, err := runtime.evaluatePolicy(
		httptest.NewRequest(http.MethodPut, "/items/1", nil),
		Registration{Name: "snippet-test"},
		"update",
		map[string]any{"status": "active"},
	)
	if err != nil {
		t.Fatal(err)
	}
	if !allowed {
		t.Fatal("expected policy body to allow an active item")
	}
	allowed, err = runtime.evaluatePolicy(
		httptest.NewRequest(http.MethodPut, "/items/1", nil),
		Registration{Name: "snippet-test"},
		"update",
		map[string]any{"status": "archived"},
	)
	if err != nil {
		t.Fatal(err)
	}
	if allowed {
		t.Fatal("expected policy body to deny an archived item")
	}
}

func TestGoCustomMiddlewareCanShortCircuitOrContinue(t *testing.T) {
	body := `mediaType, _, err := mime.ParseMediaType(request.Header("Content-Type"))
if err != nil || (mediaType != "application/json" && !strings.HasSuffix(mediaType, "+json")) {
	return response.JSON(415, map[string]string{"message": "JSON required"})
}
return next()`
	runtime := testGoSnippetRuntime("middleware:requireJson", body)
	module := Registration{Name: "snippet-test"}

	request := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(`{}`))
	request.Header.Set("Content-Type", "text/plain")
	value, runErr, problem := runtime.executeValue(
		httptest.NewRecorder(),
		request,
		modulespec.EndpointSpec{Operation: "middleware:requireJson", Body: body},
		module,
	)
	if problem != "" || runErr != nil {
		t.Fatalf("run short-circuit middleware: value=%v error=%v problem=%q", value, runErr, problem)
	}
	result, ok := value.(*rt.Result)
	if !ok || result.Status != http.StatusUnsupportedMediaType {
		t.Fatalf("middleware result = %#v, want a 415 response", value)
	}

	request = httptest.NewRequest(http.MethodPost, "/", strings.NewReader(`{}`))
	request.Header.Set("Content-Type", "application/json")
	value, runErr, problem = runtime.executeValue(
		httptest.NewRecorder(),
		request,
		modulespec.EndpointSpec{Operation: "middleware:requireJson", Body: body},
		module,
	)
	if problem != "" || runErr != nil || value != nil {
		t.Fatalf("run continuing middleware: value=%v error=%v problem=%q", value, runErr, problem)
	}
}

func TestGoPolicyRejectsMalformedBodies(t *testing.T) {
	for _, body := range []string{`return item[`, `if user != nil {`} {
		encoded := base64.StdEncoding.EncodeToString([]byte(body))
		if validGoPolicySnippet(encoded) {
			t.Errorf("malformed policy body was accepted: %q", body)
		}
	}
}

func TestGoDefaultPolicyUsesOwnerAndAdminFallback(t *testing.T) {
	record := map[string]any{"owner_id": int64(7)}
	owner := authUser{ID: 7, Role: "member"}
	other := authUser{ID: 8, Role: "member"}
	admin := authUser{ID: 8, Role: "admin"}

	if !defaultGoPolicyAllowed(true, owner, record) {
		t.Fatal("expected the record owner to be allowed")
	}
	if defaultGoPolicyAllowed(true, other, record) {
		t.Fatal("expected a non-owner to be denied")
	}
	if !defaultGoPolicyAllowed(true, admin, record) {
		t.Fatal("expected an admin to be allowed")
	}
	if defaultGoPolicyAllowed(false, admin, record) {
		t.Fatal("expected an unauthenticated request to be denied")
	}
}

func testGoSnippetRuntime(operation, body string) *moduleRuntime {
	operations := map[string]string{operation: body}
	return &moduleRuntime{
		module:     "snippet-test",
		prelude:    []string{"var __sid int64"},
		imports:    hoistedImports(operations),
		operations: operations,
		entries:    map[string]*runtimeEntry{},
	}
}
