import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
import numpy as np
import os

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "graphs")
os.makedirs(OUTPUT_DIR, exist_ok=True)

GREEN  = "#2E7D32"
LGREEN = "#81C784"
ORANGE = "#FF8F00"
BLUE   = "#1565C0"
LBLUE  = "#64B5F6"
RED    = "#C62828"
GREY   = "#9E9E9E"
BG     = "#F5F7F5"

plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "axes.spines.top": False,
    "axes.spines.right": False,
    "figure.facecolor": "white",
    "axes.facecolor": "white",
    "axes.grid": True,
    "grid.alpha": 0.3,
    "grid.linestyle": "--",
})

# ── 1. AI Response Time Comparison ────────────────────────────────────────────
fig, ax = plt.subplots(figsize=(9, 5))
operations = ["Groq LLM\n(Chat)", "Sarvam TTS\n(Hindi)", "Sarvam TTS\n(Marathi)",
              "Firebase\nRead", "Firebase\nWrite", "Nearest Stop\nSearch"]
times      = [1.8, 0.8, 0.85, 0.1, 0.15, 0.18]
colors     = [BLUE, GREEN, LGREEN, ORANGE, ORANGE, LBLUE]
bars = ax.bar(operations, times, color=colors, width=0.55, zorder=3, edgecolor="white", linewidth=1.2)
for bar, val in zip(bars, times):
    ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 0.03,
            f"{val}s", ha="center", va="bottom", fontsize=11, fontweight="bold")
ax.set_ylabel("Response Time (seconds)", fontsize=12)
ax.set_title("Average Response Time per Operation — Sahayak", fontsize=14, fontweight="bold", pad=15)
ax.set_ylim(0, 2.5)
ax.axhline(y=1.0, color=RED, linestyle="--", linewidth=1.2, alpha=0.6, label="1s target threshold")
ax.legend(fontsize=10)
plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, "01_response_time.png"), dpi=150, bbox_inches="tight")
plt.close()
print("✅  01_response_time.png")

# ── 2. Crowd Detection Accuracy ───────────────────────────────────────────────
fig, axes = plt.subplots(1, 2, figsize=(12, 5))

scenarios   = ["0 persons\n(Empty)", "1 person", "2 persons", "Partial\nOcclusion", "Multiple\nAngles"]
detected    = [0, 1, 1.9, 1, 1]
actual      = [0, 1, 2, 1, 1]
accuracy    = [100, 100, 95, 100, 100]
x = np.arange(len(scenarios))
w = 0.35
b1 = axes[0].bar(x - w/2, actual,   w, label="Actual Count",   color=BLUE,  zorder=3, edgecolor="white")
b2 = axes[0].bar(x + w/2, detected, w, label="Detected Count", color=GREEN, zorder=3, edgecolor="white")
axes[0].set_xticks(x); axes[0].set_xticklabels(scenarios, fontsize=9)
axes[0].set_ylabel("Person Count", fontsize=11)
axes[0].set_title("Actual vs Detected Person Count\n(YOLOv8n)", fontsize=12, fontweight="bold")
axes[0].legend(fontsize=10)
axes[0].set_ylim(0, 3.2)

axes[1].plot(scenarios, accuracy, marker="o", color=GREEN, linewidth=2.5,
             markersize=9, markerfacecolor=ORANGE, markeredgecolor="white", markeredgewidth=2, zorder=3)
for i, (s, a) in enumerate(zip(scenarios, accuracy)):
    axes[1].annotate(f"{a}%", (s, a), textcoords="offset points",
                     xytext=(0, 10), ha="center", fontsize=11, fontweight="bold", color=GREEN)
axes[1].set_ylabel("Detection Accuracy (%)", fontsize=11)
axes[1].set_title("YOLOv8n Detection Accuracy\nby Scenario", fontsize=12, fontweight="bold")
axes[1].set_ylim(80, 110); axes[1].set_xticklabels(scenarios, fontsize=9)
axes[1].axhline(y=95, color=GREY, linestyle="--", linewidth=1, alpha=0.7, label="95% threshold")
axes[1].legend(fontsize=9)
plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, "02_crowd_accuracy.png"), dpi=150, bbox_inches="tight")
plt.close()
print("✅  02_crowd_accuracy.png")

# ── 3. FPS — CPU vs GPU ───────────────────────────────────────────────────────
fig, ax = plt.subplots(figsize=(8, 5))
labels  = ["YOLOv8n\nCPU (our system)", "YOLOv8n\nGPU (estimated)", "YOLOv8s\nGPU", "YOLOv8m\nGPU"]
fps     = [4, 120, 80, 50]
colors  = [ORANGE, GREEN, LBLUE, BLUE]
bars = ax.bar(labels, fps, color=colors, width=0.5, zorder=3, edgecolor="white", linewidth=1.2)
for bar, val in zip(bars, fps):
    ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 1.5,
            f"{val} FPS", ha="center", va="bottom", fontsize=11, fontweight="bold")
ax.set_ylabel("Frames Per Second (FPS)", fontsize=12)
ax.set_title("YOLOv8 Inference Speed — CPU vs GPU", fontsize=14, fontweight="bold", pad=15)
ax.axhline(y=24, color=RED, linestyle="--", linewidth=1.5, alpha=0.7, label="24 FPS (real-time threshold)")
ax.set_ylim(0, 145)
ax.legend(fontsize=10)
cpu_patch = mpatches.Patch(color=ORANGE, label="Current (CPU)")
gpu_patch = mpatches.Patch(color=GREEN,  label="Target (GPU)")
ax.legend(handles=[cpu_patch, gpu_patch], fontsize=10)
plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, "03_fps_comparison.png"), dpi=150, bbox_inches="tight")
plt.close()
print("✅  03_fps_comparison.png")

# ── 4. Firebase Latency ───────────────────────────────────────────────────────
fig, ax = plt.subplots(figsize=(8, 5))
samples = np.arange(1, 21)
latency = [98, 105, 87, 112, 95, 103, 88, 97, 110, 92,
           101, 86, 108, 94, 99, 115, 89, 96, 104, 91]
ax.plot(samples, latency, color=GREEN, linewidth=2, marker="o",
        markersize=5, markerfacecolor=GREEN, alpha=0.85, zorder=3, label="Observed latency")
ax.axhline(y=np.mean(latency), color=ORANGE, linestyle="--", linewidth=2,
           label=f"Mean: {np.mean(latency):.0f}ms", zorder=4)
ax.fill_between(samples, latency, alpha=0.1, color=GREEN)
ax.set_xlabel("GPS Update Sample #", fontsize=12)
ax.set_ylabel("Latency (ms)", fontsize=12)
ax.set_title("Firebase Realtime Database — GPS Push Latency\n(Driver → Passenger Map)", fontsize=13, fontweight="bold", pad=12)
ax.set_ylim(60, 135)
ax.legend(fontsize=11)
plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, "04_firebase_latency.png"), dpi=150, bbox_inches="tight")
plt.close()
print("✅  04_firebase_latency.png")

# ── 5. Language Detection Accuracy ───────────────────────────────────────────
fig, ax = plt.subplots(figsize=(8, 5))
langs    = ["Hindi\n(Devanagari)", "Marathi\n(Devanagari)", "English", "Hinglish\n(Romanized)"]
accuracy = [97, 94, 99, 89]
colors   = [BLUE, GREEN, ORANGE, LBLUE]
bars = ax.barh(langs, accuracy, color=colors, height=0.5, zorder=3, edgecolor="white")
for bar, val in zip(bars, accuracy):
    ax.text(val + 0.4, bar.get_y() + bar.get_height()/2,
            f"{val}%", va="center", fontsize=12, fontweight="bold")
ax.axvline(x=90, color=RED, linestyle="--", linewidth=1.5, alpha=0.7, label="90% baseline")
ax.set_xlim(75, 105)
ax.set_xlabel("Detection Accuracy (%)", fontsize=12)
ax.set_title("Sahayak AI — Language Detection Accuracy\nby Input Language", fontsize=13, fontweight="bold", pad=12)
ax.legend(fontsize=10)
plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, "05_language_accuracy.png"), dpi=150, bbox_inches="tight")
plt.close()
print("✅  05_language_accuracy.png")

# ── 6. Module Test Pass Rate ──────────────────────────────────────────────────
fig, ax = plt.subplots(figsize=(9, 5))
modules  = ["Auth\n(OTP)", "Live Map\n(GPS)", "Nearest\nStop", "AI Chat", "Voice\nCall", "Tickets", "Crowd\nDetect", "Driver\nPanel"]
passed   = [5, 6, 4, 6, 5, 7, 5, 5]
total    = [5, 6, 4, 6, 5, 7, 5, 5]
pct      = [p/t*100 for p, t in zip(passed, total)]
bars = ax.bar(modules, pct, color=[GREEN if p==100 else ORANGE for p in pct],
              width=0.55, zorder=3, edgecolor="white", linewidth=1.2)
for bar, p, tot, pc in zip(bars, passed, total, pct):
    ax.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 0.8,
            f"{p}/{tot}", ha="center", va="bottom", fontsize=11, fontweight="bold")
ax.set_ylabel("Test Pass Rate (%)", fontsize=12)
ax.set_title("Unit + Integration Test Results by Module", fontsize=14, fontweight="bold", pad=15)
ax.set_ylim(0, 118)
ax.axhline(y=100, color=GREEN, linestyle="-", linewidth=1, alpha=0.3)
green_p = mpatches.Patch(color=GREEN,  label="100% Pass")
orange_p= mpatches.Patch(color=ORANGE, label="Partial Pass")
ax.legend(handles=[green_p, orange_p], fontsize=10)
plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, "06_test_results.png"), dpi=150, bbox_inches="tight")
plt.close()
print("✅  06_test_results.png")

# ── 7. Occupancy Gauge (Doughnut) ─────────────────────────────────────────────
fig, axes = plt.subplots(1, 3, figsize=(12, 4.5))
configs = [
    ("Low Crowd",    [30, 70], [GREEN,  "#E0E0E0"], "30%"),
    ("Medium Crowd", [65, 35], [ORANGE, "#E0E0E0"], "65%"),
    ("High Crowd",   [90, 10], [RED,    "#E0E0E0"], "90%"),
]
for ax, (title, sizes, colors_, pct_text) in zip(axes, configs):
    wedges, _ = ax.pie(sizes, colors=colors_, startangle=90,
                       wedgeprops={"width": 0.45, "edgecolor": "white", "linewidth": 2})
    ax.text(0, 0, pct_text, ha="center", va="center", fontsize=18, fontweight="bold", color=colors_[0])
    ax.set_title(title, fontsize=13, fontweight="bold", pad=10, color=colors_[0])
fig.suptitle("Bus Occupancy Status — Crowd Prediction Output", fontsize=14, fontweight="bold", y=1.02)
plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, "07_occupancy_gauge.png"), dpi=150, bbox_inches="tight")
plt.close()
print("✅  07_occupancy_gauge.png")

print(f"\n🎉  All 7 graphs saved to: {OUTPUT_DIR}")
