/* Hublot_Cheung */
import { useEffect, useRef, useState } from 'react';
import {
  addAutomationLane,
  addAutomationPoint,
  removeAutomationLane,
  removeAutomationPoint,
  updateAutomationPoint,
} from '../core/project';
import { useI18n } from '../i18n/useI18n';
import { useAppStore } from '../store/useAppStore';
import { useProjectStore } from '../store/useProjectStore';

const PX_PER_BEAT = 28;
const CANVAS_H = 220;
const PAD_TOP = 18;
const PAD_BOTTOM = 18;

function snapBeat(value: number, grid = 0.25): number {
  const step = grid > 0 ? grid : 0.25;
  return Math.round(value / step) * step;
}

export function Automation() {
  const { t } = useI18n();
  const project = useProjectStore((s) => s.project);
  const mutate = useProjectStore((s) => s.mutate);
  const selectedTrackId = useProjectStore((s) => s.selectedTrackId);
  const selectTrack = useProjectStore((s) => s.selectTrack);
  const quantize = useAppStore((s) => s.preferences.quantize);
  const [laneId, setLaneId] = useState<string | null>(null);
  const [param, setParam] = useState('volume');
  const [selectedPoint, setSelectedPoint] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ index: number; beat: number; value: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ index: number; laneId: string } | null>(null);

  const track = project.tracks.find((tr) => tr.id === selectedTrackId) ?? project.tracks[0];
  const lanes = project.automation;
  const activeLane = lanes.find((lane) => lane.id === laneId) ?? lanes[0];
  const totalBeats = Math.max(project.lengthBeats, 16);
  const width = totalBeats * PX_PER_BEAT + 40;

  useEffect(() => {
    if (!drag) return;
    const handleMove = (e: PointerEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const current = dragRef.current;
      if (!rect || !current) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const beat = Math.max(0, Math.min(totalBeats, snapBeat(x / PX_PER_BEAT, quantize)));
      const usable = CANVAS_H - PAD_TOP - PAD_BOTTOM;
      const value = Math.max(0, Math.min(1, 1 - (y - PAD_TOP) / usable));
      setDrag({ index: current.index, beat, value: Number(value.toFixed(3)) });
    };
    const handleUp = () => {
      const current = dragRef.current;
      if (current && drag) {
        mutate((p) =>
          updateAutomationPoint(p, current.laneId, current.index, drag.beat, drag.value),
        );
      }
      dragRef.current = null;
      setDrag(null);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [drag, mutate, totalBeats, quantize]);

  const paramLabel = (value: string): string => {
    if (value === 'volume') return t('automation.volume');
    if (value === 'pan') return t('automation.pan');
    if (value === 'filter') return t('automation.filter');
    if (value.startsWith('send:')) {
      const busId = value.slice(5);
      const bus = project.buses.find((b) => b.id === busId);
      return t('automation.send', { name: bus?.name ?? busId });
    }
    return value;
  };

  const handleAddLane = () => {
    if (!track) return;
    const next = addAutomationLane(project, track.id, param);
    const added = next.automation.find(
      (lane) => lane.target.trackId === track.id && lane.target.param === param,
    );
    mutate(() => next);
    if (added) {
      setLaneId(added.id);
      setSelectedPoint(null);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeLane) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const beat = Math.max(0, Math.min(totalBeats, snapBeat(x / PX_PER_BEAT, quantize)));
    const usable = CANVAS_H - PAD_TOP - PAD_BOTTOM;
    const value = Math.max(0, Math.min(1, 1 - (y - PAD_TOP) / usable));
    mutate((p) => addAutomationPoint(p, activeLane.id, beat, Number(value.toFixed(3))));
  };

  const points = activeLane ? [...activeLane.points].sort((a, b) => a.beat - b.beat) : [];
  const displayPoints = points.map((point, index) =>
    drag && drag.index === index ? { beat: drag.beat, value: drag.value } : point,
  );
  const usable = CANVAS_H - PAD_TOP - PAD_BOTTOM;
  const toY = (value: number) => PAD_TOP + (1 - value) * usable;
  const polyline = displayPoints
    .map((point) => `${point.beat * PX_PER_BEAT},${toY(point.value)}`)
    .join(' ');

  const laneLabel = (laneIdValue: string): string => {
    const lane = lanes.find((item) => item.id === laneIdValue);
    if (!lane) return '';
    const laneTrack = project.tracks.find((tr) => tr.id === lane.target.trackId);
    return `${laneTrack?.name ?? '?'} · ${paramLabel(lane.target.param)}`;
  };

  return (
    <div className="automation-view">
      <div className="workspace-toolbar">
        <div>
          <h2 className="workspace-title">{t('automation.title')}</h2>
          <p className="workspace-hint">{t('automation.hint')}</p>
        </div>
        <div className="toolbar-actions">
          <select
            className="input input-sm"
            value={track?.id ?? ''}
            onChange={(e) => selectTrack(e.target.value)}
            aria-label={t('automation.track')}
          >
            {project.tracks.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.name}
              </option>
            ))}
          </select>
          <select
            className="input input-sm"
            value={param}
            onChange={(e) => setParam(e.target.value)}
            aria-label={t('automation.param')}
          >
            <option value="volume">{t('automation.volume')}</option>
            <option value="pan">{t('automation.pan')}</option>
            <option value="filter">{t('automation.filter')}</option>
            {project.buses.map((bus) => (
              <option key={bus.id} value={`send:${bus.id}`}>
                {t('automation.send', { name: bus.name })}
              </option>
            ))}
          </select>
          <button className="btn btn-primary btn-xs" onClick={handleAddLane}>
            + {t('automation.addLane')}
          </button>
          {activeLane && (
            <button
              className="btn btn-ghost btn-xs danger-text"
              onClick={() => {
                mutate((p) => removeAutomationLane(p, activeLane.id));
                setLaneId(null);
                setSelectedPoint(null);
              }}
            >
              {t('automation.removeLane')}
            </button>
          )}
          {activeLane && selectedPoint !== null && (
            <button
              className="btn btn-ghost btn-xs danger-text"
              onClick={() => {
                mutate((p) => removeAutomationPoint(p, activeLane.id, selectedPoint));
                setSelectedPoint(null);
              }}
            >
              {t('automation.deletePoint')}
            </button>
          )}
        </div>
      </div>

      <div className="automation-body">
        {lanes.length === 0 && <div className="empty-state">{t('automation.empty')}</div>}
        {lanes.length > 0 && (
          <>
            <div className="auto-lane-tabs">
              {lanes.map((lane) => (
                <button
                  key={lane.id}
                  className={`tab-btn ${activeLane?.id === lane.id ? 'active' : ''}`}
                  onClick={() => {
                    setLaneId(lane.id);
                    setSelectedPoint(null);
                  }}
                >
                  {laneLabel(lane.id)}
                </button>
              ))}
            </div>
            {activeLane && (
              <div className="auto-scroll">
                <div
                  className="auto-canvas"
                  ref={canvasRef}
                  style={{ width, height: CANVAS_H }}
                  onClick={handleCanvasClick}
                >
                  <svg width={width} height={CANVAS_H} className="auto-svg">
                    {displayPoints.length > 1 && (
                      <polyline points={polyline} fill="none" stroke="#8b7cff" strokeWidth={2} />
                    )}
                    {displayPoints.length > 0 && (
                      <line
                        x1={0}
                        y1={toY(displayPoints[0].value)}
                        x2={displayPoints[0].beat * PX_PER_BEAT}
                        y2={toY(displayPoints[0].value)}
                        stroke="rgba(139,124,255,0.45)"
                        strokeWidth={1}
                        strokeDasharray="4 4"
                      />
                    )}
                  </svg>
                  {displayPoints.map((point, index) => (
                    <button
                      key={`${index}-${point.beat}`}
                      className={`auto-point ${selectedPoint === index ? 'selected' : ''}`}
                      style={{
                        left: point.beat * PX_PER_BEAT,
                        top: toY(point.value),
                      }}
                      title={`${point.beat}b · ${(point.value * 100).toFixed(0)}%`}
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        setSelectedPoint(index);
                        dragRef.current = { index, laneId: activeLane.id };
                        setDrag({ index, beat: point.beat, value: point.value });
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
