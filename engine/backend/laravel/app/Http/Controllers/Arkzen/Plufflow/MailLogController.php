<?php

// ============================================================
// ARKZEN GENERATED CONTROLLER — MailLogController
// Tatemono: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T12:30:50.612639Z
// ============================================================

namespace App\Http\Controllers\Arkzen\Plufflow;

use App\Http\Controllers\Controller;
use App\Models\Arkzen\Plufflow\MailLog;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;

class MailLogController extends Controller
{
    /**
     * Sent email log
     */
    public function index(Request $request): JsonResponse
    {
        $query = MailLog::query();


        $results = $query->orderBy('created_at', 'desc')->get();

        return response()->json($results);
    }

    /**
     * Send one outreach email
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'mail' => 'required|string',
            'to' => 'required|email',
            'data' => 'array'
        ]);

        $user = $request->user('sanctum');

        $mailKey = $validated['mail'];
        $className = \Illuminate\Support\Str::studly(str_replace('-', '_', $mailKey)) . 'Mail';
        $fullClass = "\\App\\Mail\\Arkzen\\Plufflow\\" . $className;

        if (!class_exists($fullClass)) {
            throw new \InvalidArgumentException('Unknown mail type: ' . $mailKey);
        }

        \Mail::to($validated['to'])->send(new $fullClass( ...array_values($validated['data'] ?? []) ));

        $mailLog = MailLog::create([
            'user_id'   => $user?->id,
            'to_email'  => $validated['to'],
            'subject'   => $fullClass::$subject ?? $mailKey,
            'mail_class'=> $fullClass,
            'status'    => 'sent',
        ]);

        return response()->json($mailLog, 201);
    }
}
