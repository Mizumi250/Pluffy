<?php

// ============================================================
// ARKZEN GENERATED CONTROLLER — CvFileController
// Tatemono: plufflow
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-10T14:35:01.453067Z
// ============================================================

namespace App\Http\Controllers\Arkzen\Plufflow;

use App\Http\Controllers\Controller;
use App\Models\Arkzen\Plufflow\CvFile;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;

class CvFileController extends Controller
{
    /**
     * List uploaded CV files
     */
    public function index(Request $request): JsonResponse
    {
        $records = CvFile::latest()->get()->map(function ($file) {
            $file->url = $file->is_image
                ? '/storage/' . ltrim($file->disk_path, '/')
                : null;
            return $file;
        });

        return response()->json(['data' => $records]);
    }

    /**
     * Upload a CV
     */
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'files' => 'required|array',
            'files.*' => 'file|max:5120'
        ]);

        $uploaded = [];

        foreach ($request->file('files', []) as $file) {
            $originalName = $file->getClientOriginalName();
            $storedName   = $file->store('arkzen/' . $this->tatemonoSlug(), 'public');
            $isImage      = str_starts_with($file->getMimeType(), 'image/');

            $record = CvFile::create([
                'user_id'       => auth()->id(),
                'original_name' => $originalName,
                'stored_name'   => basename($storedName),
                'mime_type'     => $file->getMimeType(),
                'size_bytes'    => $file->getSize(),
                'disk_path'     => $storedName,
                'is_image'      => $isImage,
            ]);

            if ($isImage) {
                $record->url = '/storage/' . ltrim($storedName, '/');
            }

            $uploaded[] = $record;
        }

        return response()->json(['data' => $uploaded], 201);
    }

    /**
     * Delete a CV
     */
    public function destroy(CvFile $cvFile): JsonResponse
    {
        if (\Storage::disk('public')->exists($cvFile->disk_path)) {
            \Storage::disk('public')->delete($cvFile->disk_path);
        }

        $cvFile->delete();

        return response()->json(['message' => 'File deleted']);
    }

    /**
     * Download or public URL for a CV
     */
    public function fileUrl(CvFile $cvFile): \Symfony\Component\HttpFoundation\BinaryFileResponse|JsonResponse
    {
        $fullPath = \Storage::disk('public')->path($cvFile->disk_path);

        if (!\Storage::disk('public')->exists($cvFile->disk_path)) {
            return response()->json(['message' => 'File not found'], 404);
        }

        return response()->download($fullPath, $cvFile->original_name, [
            'Content-Type' => $cvFile->mime_type,
        ]);
    }

    // ─────────────────────────────────────────────
    // HELPER
    // ─────────────────────────────────────────────

    private function tatemonoSlug(): string
    {
        // Derives the tatemono slug from the Arkzen namespace segment
        // e.g. App\Http\Controllers\Arkzen\UploadTest\UploadedFileController → upload-test
        $parts   = explode('\\', static::class);
        $idx     = array_search('Arkzen', $parts);
        $segment = ($idx !== false && isset($parts[$idx + 1])) ? $parts[$idx + 1] : class_basename(static::class);
        $words   = preg_split('/(?=[A-Z])/', $segment, -1, PREG_SPLIT_NO_EMPTY);
        return strtolower(implode('-', $words));
    }
}
