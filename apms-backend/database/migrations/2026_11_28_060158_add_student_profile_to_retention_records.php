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
        Schema::table('retention_records', function (Blueprint $table) {
            // When the student first enrolled in the program.
            $table->string('started_school_year', 9)->nullable()->after('student_name');
            $table->string('started_semester', 10)->nullable()->after('started_school_year');
            // inside | outside (Tagaytay)
            $table->string('address_area', 10)->nullable()->after('started_semester');
            $table->unsignedTinyInteger('age')->nullable()->after('address_area');
            // Curriculum completed = units_taken / total_units x 100
            $table->unsignedSmallInteger('units_taken')->nullable()->after('age');
            $table->unsignedSmallInteger('total_units')->nullable()->after('units_taken');
            $table->boolean('is_scholar')->nullable()->after('total_units');
            // General Weighted Average, 1.00 (highest) to 5.00
            $table->decimal('gwa', 3, 2)->nullable()->after('is_scholar');
        });
    }

    public function down(): void
    {
        Schema::table('retention_records', function (Blueprint $table) {
            $table->dropColumn([
                'started_school_year',
                'started_semester',
                'address_area',
                'age',
                'units_taken',
                'total_units',
                'is_scholar',
                'gwa',
            ]);
        });
    }
};
