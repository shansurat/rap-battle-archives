import React from "react";
import {
  ActivityLogIcon, TextAlignLeftIcon, ArrowDownIcon, ArrowLeftIcon, ArrowRightIcon,
  ArrowUpIcon, HeightIcon, ArrowTopRightIcon, CalendarIcon as RadixCalendarIcon,
  TextIcon, CheckIcon as RadixCheckIcon, CheckboxIcon, ChevronDownIcon as RadixChevronDownIcon,
  ChevronLeftIcon as RadixChevronLeftIcon, ChevronRightIcon as RadixChevronRightIcon,
  ChevronUpIcon as RadixChevronUpIcon, ClockIcon, CopyIcon, HobbyKnifeIcon, ExternalLinkIcon,
  EyeOpenIcon, FileTextIcon, LightningBoltIcon, GridIcon, DragHandleDots2Icon, InfoCircledIcon,
  GlobeIcon, LaptopIcon, ViewHorizontalIcon, DashboardIcon, LinkBreak2Icon, ListBulletIcon,
  UpdateIcon, ExitIcon, SewingPinIcon, SpeakerLoudIcon, MinusIcon as RadixMinusIcon, MoonIcon,
  DotsHorizontalIcon, PlayIcon, ViewVerticalIcon, PlusIcon, BoxIcon, ResetIcon, MagnifyingGlassIcon,
  GearIcon, LockClosedIcon, MixerHorizontalIcon, SquareIcon as RadixSquareIcon, PersonIcon, SunIcon,
  Crosshair2Icon, TrashIcon, StarFilledIcon, AvatarIcon, VideoIcon, Cross2Icon, ExclamationTriangleIcon,
  Pencil1Icon, MixIcon, LayersIcon, CounterClockwiseClockIcon, ReloadIcon, PauseIcon, SpeakerOffIcon,
  BarChartIcon, EnterFullScreenIcon, CircleIcon, ImageIcon, Link1Icon, BookmarkIcon, ArchiveIcon,
  UploadIcon, MagicWandIcon, TrackPreviousIcon, TrackNextIcon, BookmarkFilledIcon, DesktopIcon,
  DotsVerticalIcon, Pencil2Icon, DownloadIcon, BorderAllIcon, CheckCircledIcon, CrossCircledIcon,
  Share2Icon
} from "@radix-ui/react-icons";
import { LucideIcon as OriginalLucideIcon } from "lucide-react";

export type LucideIcon = React.FC<React.SVGProps<SVGSVGElement> & { size?: number | string }>;

function createIcon(RadixIcon: React.ElementType): LucideIcon {
  return function IconWrapper({ size = 24, className, ...props }) {
    return <RadixIcon width={size} height={size} className={className} {...props} />;
  };
}

export const Activity = createIcon(ActivityLogIcon);
export const AlignLeft = createIcon(TextAlignLeftIcon);
export const AlertTriangle = createIcon(ExclamationTriangleIcon);
export const AlertCircle = createIcon(InfoCircledIcon);
export const AudioLines = createIcon(BarChartIcon);
export const ArrowDown = createIcon(ArrowDownIcon);
export const ArrowLeft = createIcon(ArrowLeftIcon);
export const ArrowRight = createIcon(ArrowRightIcon);
export const ArrowUp = createIcon(ArrowUpIcon);
export const ArrowUpDown = createIcon(HeightIcon);
export const ArrowUpRight = createIcon(ArrowTopRightIcon);
export const BrainCircuit = createIcon(LightningBoltIcon);
export const Calendar = createIcon(RadixCalendarIcon);
export const CalendarIcon = createIcon(RadixCalendarIcon);
export const Captions = createIcon(TextIcon);
export const Check = createIcon(RadixCheckIcon);
export const CheckIcon = createIcon(RadixCheckIcon);
export const CircleCheckIcon = createIcon(CheckCircledIcon);
export const CheckSquare = createIcon(CheckboxIcon);
export const ChevronDown = createIcon(RadixChevronDownIcon);
export const ChevronDownIcon = createIcon(RadixChevronDownIcon);
export const ChevronLeft = createIcon(RadixChevronLeftIcon);
export const ChevronLeftIcon = createIcon(RadixChevronLeftIcon);
export const ChevronRight = createIcon(RadixChevronRightIcon);
export const ChevronRightIcon = createIcon(RadixChevronRightIcon);
export const ChevronUpIcon = createIcon(RadixChevronUpIcon);
export const Circle = createIcon(CircleIcon);
export const Clock = createIcon(ClockIcon);
export const Cloud = createIcon(UploadIcon);
export const Copy = createIcon(CopyIcon);
export const Crown = createIcon(HobbyKnifeIcon);
export const Database = createIcon(ArchiveIcon);
export const Edit2 = createIcon(Pencil2Icon);
export const ExternalLink = createIcon(ExternalLinkIcon);
export const Eye = createIcon(EyeOpenIcon);
export const FileText = createIcon(FileTextIcon);
export const Flag = createIcon(BookmarkFilledIcon);
export const Flame = createIcon(LightningBoltIcon);
export const Gavel = createIcon(HobbyKnifeIcon);
export const Globe = createIcon(GlobeIcon);
export const Grid3x3 = createIcon(GridIcon);
export const GripVertical = createIcon(DragHandleDots2Icon);
export const GripVerticalIcon = createIcon(DragHandleDots2Icon);
export const Hash = createIcon(BorderAllIcon);
export const History = createIcon(CounterClockwiseClockIcon);
export const Image = createIcon(ImageIcon);
export const Info = createIcon(InfoCircledIcon);
export const InfoIcon = createIcon(InfoCircledIcon);
export const Languages = createIcon(GlobeIcon);
export const Laptop = createIcon(LaptopIcon);
export const Layers = createIcon(LayersIcon);
export const Layout = createIcon(ViewHorizontalIcon);
export const LayoutDashboard = createIcon(DashboardIcon);
export const LayoutGrid = createIcon(GridIcon);
export const Link = createIcon(Link1Icon);
export const Link2Off = createIcon(LinkBreak2Icon);
export const List = createIcon(ListBulletIcon);
export const ListChecks = createIcon(RadixCheckIcon);
export const ListTree = createIcon(ListBulletIcon);
export const Loader2 = createIcon(UpdateIcon);
export const Loader2Icon = createIcon(UpdateIcon);
export const LogOut = createIcon(ExitIcon);
export const Map = createIcon(GlobeIcon);
export const MapPin = createIcon(SewingPinIcon);
export const Maximize = createIcon(EnterFullScreenIcon);
export const Merge = createIcon(MixIcon);
export const Mic2 = createIcon(SpeakerLoudIcon);
export const Minus = createIcon(RadixMinusIcon);
export const MinusIcon = createIcon(RadixMinusIcon);
export const Moon = createIcon(MoonIcon);
export const MoreHorizontal = createIcon(DotsHorizontalIcon);
export const MoreHorizontalIcon = createIcon(DotsHorizontalIcon);
export const MoreVertical = createIcon(DotsVerticalIcon);
export const Music = createIcon(PlayIcon);
export const Network = createIcon(Share2Icon);
export const OctagonXIcon = createIcon(CrossCircledIcon);
export const PanelLeftIcon = createIcon(ViewVerticalIcon);
export const Pause = createIcon(PauseIcon);
export const Pencil = createIcon(Pencil1Icon);
export const Play = createIcon(PlayIcon);
export const Plus = createIcon(PlusIcon);
export const RectangleVertical = createIcon(BoxIcon);
export const RefreshCw = createIcon(ReloadIcon);
export const RotateCcw = createIcon(ResetIcon);
export const RotateCw = createIcon(ReloadIcon);
export const Save = createIcon(DownloadIcon);
export const Search = createIcon(MagnifyingGlassIcon);
export const SearchIcon = createIcon(MagnifyingGlassIcon);
export const Settings = createIcon(GearIcon);
export const Shield = createIcon(LockClosedIcon);
export const SkipBack = createIcon(TrackPreviousIcon);
export const SkipForward = createIcon(TrackNextIcon);
export const SlidersHorizontal = createIcon(MixerHorizontalIcon);
export const Sparkles = createIcon(MagicWandIcon);
export const Square = createIcon(RadixSquareIcon);
export const SquareIcon = createIcon(RadixSquareIcon);
export const SquarePlay = createIcon(PlayIcon);
export const SquareUser = createIcon(PersonIcon);
export const Sun = createIcon(SunIcon);
export const Swords = createIcon(Crosshair2Icon);
export const Tag = createIcon(BookmarkIcon);
export const Trash2 = createIcon(TrashIcon);
export const TriangleAlertIcon = createIcon(ExclamationTriangleIcon);
export const Trophy = createIcon(StarFilledIcon);
export const Tv2 = createIcon(DesktopIcon);
export const Users = createIcon(AvatarIcon);
export const Video = createIcon(VideoIcon);
export const Volume2 = createIcon(SpeakerLoudIcon);
export const VolumeX = createIcon(SpeakerOffIcon);
export const X = createIcon(Cross2Icon);
export const XIcon = createIcon(Cross2Icon);

export type { OriginalLucideIcon };
