export type Lang = 'en' | 'hi' | 'bn';

export type Confidence = 'high' | 'medium' | 'low';

export type WallSide = 'N' | 'E' | 'S' | 'W' | 'internal' | 'unknown';

export type OpeningExposure = 'exterior' | 'shaft' | 'internal' | 'unknown';

export type RoomType =
  | 'habitable'
  | 'bedroom'
  | 'living'
  | 'dining'
  | 'kitchen'
  | 'kitchen_dining'
  | 'pantry'
  | 'bathroom'
  | 'wc'
  | 'bathroom_wc'
  | 'store'
  | 'utility'
  | 'porch'
  | 'corridor'
  | 'garage'
  | 'other';

export interface Point2DM {
  xM: number;
  yM: number;
}

export interface RectBoundsM {
  xM: number;
  yM: number;
  widthM: number;
  lengthM: number;
}

export interface SetbackSpec {
  frontM: number | null;
  rearM: number | null;
  leftSideM: number | null;
  rightSideM: number | null;
}

export interface PlotSpec {
  widthM: number | null;
  depthM: number | null;
  areaSqM: number | null;
  outlinePointsM?: Point2DM[];
  confidence: Confidence;
}

export interface BuildingOutlineSpec {
  widthM: number | null;
  depthM: number | null;
  footprintSqM: number | null;
  buildingHeightM: number | null;
  setbacksM: SetbackSpec;
  confidence: Confidence;
}

export interface RoomSpec {
  roomId: string;
  name: string;
  roomType: RoomType;
  floorNumber: number;
  widthM: number | null;
  lengthM: number | null;
  areaSqM: number | null;
  ceilingHeightM: number | null;
  boundsM?: RectBoundsM;
  confidence: Confidence;
}

export interface DoorSpec {
  doorId: string;
  roomId: string;
  wallSide: WallSide;
  widthM: number | null;
  heightM: number | null;
  positionRatio: number | null;
  confidence: Confidence;
}

export interface WindowSpec {
  windowId: string;
  roomId: string;
  wallSide: WallSide;
  opensTo: OpeningExposure;
  widthM: number | null;
  heightM: number | null;
  sillHeightM: number | null;
  areaSqM: number | null;
  positionRatio: number | null;
  confidence: Confidence;
}

export interface StairSpec {
  stairId: string;
  widthM: number | null;
  riserM: number | null;
  treadM: number | null;
  headroomM: number | null;
  confidence: Confidence;
}

export interface PlanData {
  floorsCount: number;
  areaContext: string | null;
  northDirectionDeg: number | null;
  northConfidence: Confidence;
  plot: PlotSpec;
  buildingOutline: BuildingOutlineSpec;
  rooms: RoomSpec[];
  doors: DoorSpec[];
  windows: WindowSpec[];
  stairs: StairSpec[];
  unknownItems: string[];
}

export type VersionSource =
  | 'ai_reading'
  | 'owner_confirmation'
  | 'accepted_fix'
  | 'undo_revert';

export interface PlanVersion {
  versionId: string;
  versionNumber: number;
  parentVersionId: string | null;
  source: VersionSource;
  confirmedByOwner: boolean;
  reason: string;
  planData: PlanData;
  createdAt: string;
}

export interface ProjectNeeds {
  plotSizeSqM: number | null;
  city: string;
  floors: number;
  budgetInr: number | null;
  familySize: number | null;
}

export interface ProjectRecord {
  projectId: string;
  sessionId: string;
  title: string;
  city: string;
  uploadLocation: string | null;
  needs: ProjectNeeds;
  builderNotes: string;
  currentVersionId: string | null;
  language: Lang;
  createdAt: string;
  updatedAt: string;
}

export interface PlanFileRecord {
  fileId: string;
  projectId: string;
  pageNumber: number;
  mimeType: string;
  originalBytes: number;
  shrunkBytes: number;
  widthPx: number;
  heightPx: number;
  dataUrl: string;
  uploadedAt: string;
}

export type FindingLabel = 'Must fix' | 'Ask engineer' | 'Looks fine';

export type CheckName =
  | 'room_size'
  | 'light_and_air'
  | 'ventilation'
  | 'stairs'
  | 'setbacks'
  | 'sun_and_direction'
  | 'structure'
  | 'site_environment';

export interface FindingMeasurement {
  label: string;
  value: number;
  unit: 'm' | 'sq m' | 'percent' | 'deg';
}

export interface Finding {
  findingId: string;
  versionId: string;
  checkName: CheckName;
  label: FindingLabel;
  plainReason: string;
  sourceDocument: string;
  sourceClause: string;
  builderQuestion: string;
  numbersUsed: FindingMeasurement[];
  positiveNote: string;
  language: Lang;
  siteHintNotes: string[];
}

export type SitePhotoSlot =
  | 'north_side'
  | 'east_side'
  | 'south_side'
  | 'west_side'
  | 'road'
  | 'neighbours'
  | 'tall_buildings'
  | 'trees'
  | 'monsoon_water_marks'
  | 'compass';

export interface SitePhotoRecord {
  photoId: string;
  slot: SitePhotoSlot;
  dataUrl: string;
  bytes: number;
  capturedAt: string;
}

export type YesNoUnknown = 'yes' | 'no' | 'unknown';
export type CompassDirection8 = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW' | 'unknown';

export interface SiteQuickAnswers {
  monsoonWaterLogging: YesNoUnknown;
  roadNoisy: YesNoUnknown;
  windDirection: CompassDirection8;
}

export interface EnvironmentNote {
  noteId: string;
  text: string;
  mustCheck: boolean;
  createdAt: string;
}

export interface ResolvedLocation {
  lat: number;
  lng: number;
  placeName: string;
  source: 'gps' | 'geocoding' | 'manual';
}

export interface AirQualityHint {
  pm2_5: number | null;
  pm10: number | null;
  europeanAqi: number | null;
  usAqi: number | null;
  fetchedAt: string;
  creditUrl: 'https://open-meteo.com/';
  disclaimer: string;
}

export interface SunPathSummary {
  dateIso: string;
  sunriseIso: string | null;
  sunsetIso: string | null;
  noonAltitudeDeg: number;
  noonAzimuthDeg: number;
}

export interface SiteStudy {
  projectId: string;
  photos: SitePhotoRecord[];
  quickAnswers: SiteQuickAnswers;
  environmentNotes: EnvironmentNote[];
  location: ResolvedLocation | null;
  airHint: AirQualityHint | null;
  sunSummary: SunPathSummary | null;
  voiceNotes: string[];
  siteHints: string[];
  updatedAt: string;
}

export interface FixTargetChange {
  targetType: 'window' | 'door' | 'stair' | 'room' | 'setback';
  targetId: string;
  field: string;
  oldValue: number | string | null;
  newValue: number | string;
  unit: 'm' | 'sq m' | 'text';
}

export interface FixProposal {
  proposalId: string;
  versionId: string;
  findingId: string;
  structuralAskEngineer: boolean;
  title: string;
  reason: string;
  change: FixTargetChange | null;
  status: 'proposed' | 'accepted' | 'rejected';
}

export interface SharePacketSnapshot {
  projectTitle: string;
  versionNumber: number;
  planData: PlanData;
  findings: Finding[];
  builderQuestions: string[];
  siteStudySummary: {
    siteHints: string[];
    airHint: AirQualityHint | null;
    sunSummary: SunPathSummary | null;
  } | null;
  language: Lang;
}

export interface SharePacket {
  token: string;
  projectId: string;
  sessionId: string;
  active: boolean;
  snapshot: SharePacketSnapshot;
  createdAt: string;
  updatedAt: string;
}

export interface DailyUsageCounter {
  sessionId: string;
  dateKey: string;
  planReadingsUsed: number;
  findingWordsUsed: number;
  voiceWalksUsed: number;
  openMeteoLookupsByProject: Record<string, number>;
}

export interface ProjectLimits {
  maxProjects: number;
  maxPlanPagesPerProject: number;
  maxPhotosPerProject: number;
  maxPlanReadingsPerDay: number;
  maxVoiceWalksPerDay: number;
  maxFindingWordCallsPerDay: number;
  maxOpenMeteoLookupsPerProjectPerDay: number;
}

export const DEFAULT_PROJECT_LIMITS: ProjectLimits = {
  maxProjects: 3,
  maxPlanPagesPerProject: 6,
  maxPhotosPerProject: 8,
  maxPlanReadingsPerDay: 3,
  maxVoiceWalksPerDay: 3,
  maxFindingWordCallsPerDay: 15,
  maxOpenMeteoLookupsPerProjectPerDay: 1
};

export type KnowledgeCheckType =
  | 'room_size'
  | 'light_and_air'
  | 'ventilation'
  | 'stairs'
  | 'setbacks'
  | 'default_height';

export interface KnowledgeRuleEntry {
  ruleId: string;
  area: string;
  checkType: KnowledgeCheckType;
  subject: string;
  minAreaSqM?: number;
  minWidthM?: number;
  minHeightM?: number;
  maxRiserM?: number;
  minTreadM?: number;
  minRatio?: number;
  frontSetbackM?: number;
  rearSetbackM?: number;
  side1SetbackM?: number;
  side2SetbackM?: number;
  maxBuildingHeightM?: number;
  unit: 'm' | 'sq m' | 'ratio' | 'percent';
  document: string;
  clause: string;
  advisoryOnly: boolean;
}
