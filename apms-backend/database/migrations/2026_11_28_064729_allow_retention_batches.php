<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    // A program can now send several retention reports (batches) in one period.
    public function up(): void
    {
        Schema::table('retention_reports', function (Blueprint $table) {
            // A plain index first: MySQL needs one on program_id for its foreign key.
            $table->index(['program_id', 'academic_period_id'], 'retention_reports_program_period_index');
            $table->dropUnique(['program_id', 'academic_period_id']);
        });
    }

    public function down(): void
    {
        Schema::table('retention_reports', function (Blueprint $table) {
            $table->unique(['program_id', 'academic_period_id']);
            $table->dropIndex('retention_reports_program_period_index');
        });
    }
};
