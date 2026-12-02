package backend

import (
	"go/parser"
	"go/token"
	"strings"
)

func validGoPolicySnippet(encoded string) bool {
	body := strings.TrimSpace(decodeInterpretedBody(encoded))
	if body == "" {
		return false
	}
	source := "package policy\nfunc authorize(user any, item map[string]any) bool {\n" + body + "\n}"
	_, err := parser.ParseFile(token.NewFileSet(), "policy.go", source, parser.AllErrors)
	return err == nil
}
