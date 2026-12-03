package backend

import (
	"reflect"
	"testing"
)

func TestQueueNamesUsesConfiguredAllowlist(t *testing.T) {
	t.Setenv("QUEUE_NAMES", " heavy,custom,heavy ")

	if got, want := queueNames(), []string{"heavy", "custom"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("queueNames() = %#v, want %#v", got, want)
	}
}

func TestQueueNamesUsesDefaultsWhenConfigurationIsEmpty(t *testing.T) {
	t.Setenv("QUEUE_NAMES", " , ")

	if got, want := queueNames(), []string{"default", "heavy"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("queueNames() = %#v, want %#v", got, want)
	}
}
