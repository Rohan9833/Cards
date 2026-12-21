import {
  RotateCw,
  ListOrdered,
  SlidersHorizontal,
  Minus,
  Play,
  Puzzle,
  ScanLine,
  Layers,
  Sparkles,
  Camera,
  QrCode,
  Move,
  Hand,
  Zap,
  Star,
  Image,
  Music,
  Shuffle,
} from "lucide-react";

// scanner.icon (a string from the backend) -> component. Unknown -> ScanLine.
const ICONS = {
  RotateCw, ListOrdered, SlidersHorizontal, Minus, Play, Puzzle,
  ScanLine, Layers, Sparkles, Camera, QrCode, Move, Hand, Zap, Star,
  Image, Music, Shuffle,
};

export const getIcon = (name) => ICONS[name] || ScanLine;
