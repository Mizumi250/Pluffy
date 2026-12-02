package backend

import (
	"sort"
	"strings"
	"sync"
	"time"
	"unicode"
)

const presencePollLease = 30 * time.Second

type presencePollKey struct {
	module, userID, presenceID string
}

type presencePollLeaseEntry struct {
	name      string
	updatedAt time.Time
}

type presencePollRegistry struct {
	mu     sync.Mutex
	leases map[presencePollKey]presencePollLeaseEntry
}

var processPresencePolls = presencePollRegistry{leases: make(map[presencePollKey]presencePollLeaseEntry)}

func validPresenceID(value string) bool {
	if value == "" || value != strings.TrimSpace(value) || len(value) > 255 {
		return false
	}
	for _, character := range value {
		if unicode.IsControl(character) {
			return false
		}
	}
	return true
}

func (registry *presencePollRegistry) renewAt(module, userID, presenceID, name string, now time.Time) map[string]any {
	registry.mu.Lock()
	defer registry.mu.Unlock()
	for key, lease := range registry.leases {
		if now.Sub(lease.updatedAt) >= presencePollLease {
			delete(registry.leases, key)
		}
	}
	registry.leases[presencePollKey{module, userID, presenceID}] = presencePollLeaseEntry{name, now}

	members := make(map[string]string)
	for key, lease := range registry.leases {
		if key.module == module {
			if _, exists := members[key.userID]; !exists {
				members[key.userID] = lease.name
			}
		}
	}
	ids := make([]string, 0, len(members))
	for id := range members {
		ids = append(ids, id)
	}
	sort.Strings(ids)
	hash := make(map[string]any, len(ids))
	for _, id := range ids {
		hash[id] = map[string]string{"name": members[id]}
	}
	return map[string]any{"count": len(ids), "ids": ids, "hash": hash}
}

func (registry *presencePollRegistry) renew(module, userID, presenceID, name string) map[string]any {
	return registry.renewAt(module, userID, presenceID, name, time.Now())
}
