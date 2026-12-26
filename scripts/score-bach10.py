"""Compare an exported chat MIDI event list with a Bach10 GTNotes MATLAB file.

python score-bach10.py /path/to/GTNotes.mat /path/to/performance-events.json
Requires numpy and scipy; the four parts in order are violin, clarinet, saxophone, bassoon.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from scipy.io import loadmat
from scipy.optimize import linear_sum_assignment

args = argparse.ArgumentParser()
args.add_argument("annotations", type=Path)
args.add_argument("events", type=Path)
args.add_argument("--part", type=int, choices=range(4), default=0)
options = args.parse_args()
notes = np.asarray(json.loads(options.events.read_text()), dtype=float).reshape(-1, 3)
truth = loadmat(options.annotations, simplify_cells=True)["GTNotes"][options.part]
clock = lambda frame: .023 + (frame-1)*.010  # Bach10: window centers, MATLAB frames start at 1
ref = np.array([[np.rint(np.median(g[1])), clock(g[0, 0])] for g in truth])
delta = np.abs(ref[:, 1, None] - notes[:, 1])
report = {"reference": len(ref), "exported": len(notes)}
for ms in [50, 100]:
    valid = (ref[:, 0, None] == notes[:, 0]) & (delta <= ms/1000)
    row, col = linear_sum_assignment(np.where(valid, delta, 1000))
    matched = int(valid[row, col].sum())
    report[str(ms)+"ms"] = {"matched": matched, "precision": matched/max(1,len(notes)),
                            "recall": matched/len(ref), "f1": 2*matched/(len(ref)+len(notes))}
good = total = 0
for frames, pitches in truth:
    for t, p in zip(clock(frames), np.rint(pitches)):
        active = (notes[:, 1] <= t) & (notes[:, 1] + notes[:, 2] > t)
        good += int(p in notes[active, 0])
        total += 1
report["annotated_voiced_frames"] = {"correct_semitone": good, "total": total}
print(json.dumps(report, indent=2))
