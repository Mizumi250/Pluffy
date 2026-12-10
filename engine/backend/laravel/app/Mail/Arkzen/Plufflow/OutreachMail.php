<?php

// ============================================================
// ARKZEN GENERATED MAILABLE — OutreachMail
// Tatemono: plufflow
// Subject: A website for your business
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T15:04:41.372315Z
// ============================================================

namespace App\Mail\Arkzen\Plufflow;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OutreachMail extends Mailable
{
    use Queueable, SerializesModels;

    public readonly string $mail_message;
    public readonly string $name;

    public function __construct(string $mail_message = '', string $name = '')
    {
        $this->mail_message = $mail_message;
        $this->name = $name;
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'A website for your business',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.arkzen.plufflow.outreach',
        );
    }

    public function attachments(): array
    {
        return [];
    }
}
