'use client';

import { useEffect, useRef, useState } from 'react';
import { useUser } from '@/context/UserContext';

type Scene = { eyebrow: string; headline: string; body: string; accent: string };
const DEFAULT_SCENES: Scene[] = [
  { eyebrow: 'HAVE A BUSINESS IDEA?', headline: 'STOP WAITING. START BUILDING.', body: 'A clear starting point makes all the difference.', accent: '#19e6d0' },
  { eyebrow: 'YOUR 30-DAY ROADMAP', headline: 'KNOW WHAT TO DO NEXT.', body: 'A practical launch plan to move from idea to action.', accent: '#70d9ff' },
  { eyebrow: 'BUILT FOR ACTION', headline: 'PLAN. PRICE. FIND CUSTOMERS.', body: 'Worksheets, customer discovery tools and useful AI prompts.', accent: '#b9a0ff' },
  { eyebrow: 'MADSI BUSINESS STARTER KIT', headline: 'YOUR NEXT MOVE STARTS HERE.', body: 'Get the digital starter kit for $19. Visit madmadisonai.com/starter-kit', accent: '#19e6d0' },
];

const W = 720;
const H = 1280;
const DURATION = 15;

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawScene(ctx: CanvasRenderingContext2D, scene: Scene, index: number, progress: number, totalProgress: number) {
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#031b1e');
  bg.addColorStop(0.55, '#071522');
  bg.addColorStop(1, '#10102b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.72, H * 0.28, 10, W * 0.72, H * 0.28, 620);
  glow.addColorStop(0, scene.accent + '38');
  glow.addColorStop(1, scene.accent + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#ffffff12';
  ctx.lineWidth = 1;
  for (let y = 100; y < H; y += 80) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  const fadeIn = Math.min(1, progress * 5);
  const fadeOut = Math.min(1, (1 - progress) * 5);
  const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
  const lift = (1 - fadeIn) * 34;
  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.fillStyle = scene.accent;
  rounded(ctx, 54, 118 + lift, 10, 48, 5);
  ctx.fill();
  ctx.font = '700 22px Arial';
  ctx.fillText(scene.eyebrow, 82, 150 + lift);

  ctx.fillStyle = '#f4ffff';
  ctx.font = '900 66px Arial';
  const words = scene.headline.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > 610 && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  let y = 440 + lift - (lines.length - 1) * 36;
  for (const part of lines) { ctx.fillText(part, 54, y); y += 78; }

  ctx.fillStyle = '#c5dce4';
  ctx.font = '400 30px Arial';
  const bodyWords = scene.body.split(' ');
  const bodyLines: string[] = [];
  let bodyLine = '';
  for (const word of bodyWords) {
    const test = bodyLine ? bodyLine + ' ' + word : word;
    if (ctx.measureText(test).width > 600 && bodyLine) { bodyLines.push(bodyLine); bodyLine = word; }
    else bodyLine = test;
  }
  if (bodyLine) bodyLines.push(bodyLine);
  y += 32;
  for (const part of bodyLines) { ctx.fillText(part, 56, y); y += 43; }

  ctx.strokeStyle = scene.accent + '99';
  ctx.lineWidth = 2;
  rounded(ctx, 52, 880, 616, 180, 28);
  ctx.stroke();
  ctx.fillStyle = '#ffffff0d';
  rounded(ctx, 54, 882, 612, 176, 26);
  ctx.fill();
  ctx.fillStyle = scene.accent;
  ctx.font = '800 26px Arial';
  ctx.fillText('MADSI', 84, 936);
  ctx.fillStyle = '#e9ffff';
  ctx.font = '600 22px Arial';
  ctx.fillText('Think bigger. Build smarter. Move forward.', 84, 988);

  ctx.restore();

  ctx.fillStyle = '#ffffff70';
  ctx.font = '600 18px Arial';
  ctx.fillText('MADMADISONAI.COM', 54, 1190);
  ctx.fillStyle = '#ffffff22';
  rounded(ctx, 54, 1220, 612, 7, 4); ctx.fill();
  ctx.fillStyle = scene.accent;
  rounded(ctx, 54, 1220, 612 * totalProgress, 7, 4); ctx.fill();
  ctx.fillStyle = '#ffffff80';
  ctx.font = '600 17px Arial';
  ctx.textAlign = 'right';
  ctx.fillText(String(index + 1).padStart(2, '0') + ' / 04', 666, 150);
  ctx.textAlign = 'left';
}

export default function CreativeStudioPage() {
  const { user, loading } = useUser();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const [scenes, setScenes] = useState(DEFAULT_SCENES);
  const [status, setStatus] = useState('Ready to create');
  const [recording, setRecording] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => () => { if (downloadUrl) URL.revokeObjectURL(downloadUrl); }, [downloadUrl]);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) drawScene(ctx, scenes[0], 0, 0.5, 0.25);
  }, [scenes]);

  function updateScene(index: number, field: keyof Scene, value: string) {
    setScenes(current => current.map((scene, i) => i === index ? { ...scene, [field]: value } : scene));
  }

  async function createVideo() {
    const canvas = canvasRef.current;
    if (!canvas || recording) return;
    setError('');
    setDownloadUrl(current => { if (current) URL.revokeObjectURL(current); return ''; });
    if (!('MediaRecorder' in window) || !canvas.captureStream) {
      setError('Video recording is not supported in this browser. Open MADSI in a current desktop Chrome or Edge browser.');
      return;
    }
    const stream = canvas.captureStream(24);
    const mime = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type));
    if (!mime) { setError('This browser does not support WebM video export. Try current Chrome or Edge.'); stream.getTracks().forEach(track => track.stop()); return; }

    chunksRef.current = [];
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
    recorderRef.current = recorder;
    recorder.ondataavailable = event => { if (event.data.size) chunksRef.current.push(event.data); };
    recorder.onerror = () => { setError('The browser stopped the video recording unexpectedly. Please try again.'); setRecording(false); stream.getTracks().forEach(track => track.stop()); };
    recorder.onstop = () => {
      stream.getTracks().forEach(track => track.stop());
      const blob = new Blob(chunksRef.current, { type: mime });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setStatus('Video ready (' + (mime.includes('mp4') ? 'MP4' : 'WebM') + ') — ' + (blob.size / 1_000_000).toFixed(1) + ' MB');
      setRecording(false);
    };

    setRecording(true);
    setStatus('Rendering 9:16 promotional video…');
    recorder.start(250);
    const ctx = canvas.getContext('2d');
    if (!ctx) { recorder.stop(); setError('Could not initialize the video renderer.'); return; }
    const start = performance.now();
    const frame = (now: number) => {
      const elapsed = Math.min(DURATION, (now - start) / 1000);
      const index = Math.min(3, Math.floor(elapsed / (DURATION / 4)));
      const sceneProgress = (elapsed - index * (DURATION / 4)) / (DURATION / 4);
      drawScene(ctx, scenes[index], index, sceneProgress, elapsed / DURATION);
      if (Math.floor(elapsed) !== Math.floor(Math.max(0, elapsed - 1 / 24))) setStatus('Rendering video… ' + Math.round(elapsed / DURATION * 100) + '%');
      if (elapsed < DURATION && recorder.state === 'recording') requestAnimationFrame(frame);
      else if (recorder.state === 'recording') recorder.stop();
    };
    requestAnimationFrame(frame);
  }

  if (loading) return <main className="mad-main">Loading MADSI…</main>;
  if (!user) return <main className="mad-main"><h1>Sign in to MADSI</h1><a href="/login?next=/creative-studio">Sign in to open Creative Studio</a></main>;

  return <main className="mad-main">
    <header className="mad-hero">
      <p className="mad-eyebrow">MADSI / IN-HOUSE CREATIVE</p>
      <h1>Creative Studio</h1>
      <p className="max-w-3xl text-slate-300">Create a vertical promotional video using MADSI's built-in browser renderer. No Runway account, API key, or extra subscription required.</p>
      <nav className="mt-4 flex flex-wrap gap-4"><a href="/agents">Agent Command Center</a><a href="/synth">Synth Console</a><a href="/starter-kit">Starter Kit sales page</a></nav>
    </header>

    <section className="mad-card grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <div><h2 className="text-xl">Your 15-second Starter Kit ad</h2><p className="text-sm text-slate-400">Edit each scene before rendering. The video is generated locally in your browser.</p></div>
        {scenes.map((scene, index) => <fieldset key={index} className="space-y-2 rounded-xl border border-cyan-900 p-3">
          <legend className="px-2 font-semibold text-cyan-200">Scene {index + 1}</legend>
          <label className="block text-sm">Small heading<input maxLength={48} value={scene.eyebrow} onChange={e => updateScene(index, 'eyebrow', e.target.value)} /></label>
          <label className="block text-sm">Main message<input maxLength={90} value={scene.headline} onChange={e => updateScene(index, 'headline', e.target.value)} /></label>
          <label className="block text-sm">Supporting text<textarea rows={2} maxLength={150} value={scene.body} onChange={e => updateScene(index, 'body', e.target.value)} /></label>
        </fieldset>)}
        <button type="button" onClick={() => void createVideo()} disabled={recording}>{recording ? 'Rendering…' : 'Create my 15-second video'}</button>
        <p role="status" aria-live="polite" className="text-sm text-cyan-200">{status}</p>
        {error && <p role="alert" className="mad-error">{error}</p>}
        {downloadUrl && <a className="mad-button inline-block" href={downloadUrl} download={'madsi-starter-kit-promo.' + (downloadUrl && status.includes('(MP4)') ? 'mp4' : 'webm')}>Download promotional video</a>}
        <p className="text-xs text-slate-400">Export format: MP4 when supported by your browser, otherwise WebM; vertical 720 × 1280. This first in-house version renders animated text and branding; it does not synthesize AI footage, voiceover, or music.</p>
      </div>
      <div className="space-y-3">
        <h2 className="text-xl">Video preview</h2>
        <div className="mx-auto max-w-[340px] overflow-hidden rounded-2xl border border-cyan-800 bg-slate-950 p-2">
          <canvas ref={canvasRef} width={W} height={H} className="aspect-[9/16] w-full rounded-xl" aria-label="Vertical video preview canvas" />
        </div>
        <p className="text-center text-sm text-slate-400">9:16 vertical layout for short-form social content.</p>
      </div>
    </section>
  </main>;
}
