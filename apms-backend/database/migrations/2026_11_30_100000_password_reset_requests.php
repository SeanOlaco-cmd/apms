<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // "Forgot password?" now sends a request that the System Admin approves.
        Schema::create('password_reset_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('status', 20)->default('pending');   // pending | approved | denied
            $table->string('note', 255)->nullable();            // what the person typed, e.g. how to reach them
            $table->string('ip', 45)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('handled_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'created_at']);
        });

        // Security questions are no longer used; their stored answers are removed.
        Schema::table('users', function (Blueprint $table) {
            foreach (['security_q1', 'security_a1', 'security_q2', 'security_a2'] as $column) {
                if (Schema::hasColumn('users', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('password_reset_requests');

        Schema::table('users', function (Blueprint $table) {
            $table->string('security_q1')->nullable();
            $table->string('security_a1')->nullable();
            $table->string('security_q2')->nullable();
            $table->string('security_a2')->nullable();
        });
    }
};
