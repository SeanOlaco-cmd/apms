<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('employee_data', function (Blueprint $table) {
            // A degree the faculty member is currently taking: masters | doctorate | null.
            $table->string('pursuing_degree', 20)->nullable()->after('highest_education');
        });
    }

    public function down(): void
    {
        Schema::table('employee_data', function (Blueprint $table) {
            $table->dropColumn('pursuing_degree');
        });
    }
};
