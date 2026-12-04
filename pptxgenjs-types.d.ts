/**
 * PptxGenJS TypeScript Type Definitions
 * Version: 4.0.1+
 * Source: https://github.com/gitbrent/PptxGenJS
 *
 * This file contains all TypeScript type definitions for PptxGenJS library.
 * Use this as a reference for type-safe PowerPoint generation.
 */

// =============================================================================
// TYPE ALIASES
// =============================================================================

/** Output type for JSZip compression */
export type JSZIP_OUTPUT_TYPE = 'arraybuffer' | 'base64' | 'binarystring' | 'blob' | 'nodebuffer' | 'uint8array';

/** Output type for write operations */
export type WRITE_OUTPUT_TYPE = JSZIP_OUTPUT_TYPE | 'STREAM';

/** Available chart types */
export type CHART_NAME = 'area' | 'bar' | 'bar3D' | 'bubble' | 'bubble3D' | 'doughnut' | 'line' | 'pie' | 'radar' | 'scatter';

/** Placeholder types for slide masters */
export type PLACEHOLDER_TYPE = 'title' | 'body' | 'pic' | 'chart' | 'tbl' | 'media';

/** Shape name - 180+ available shapes organized by category */
export type SHAPE_NAME =
  // Basic Shapes
  | 'rect' | 'roundRect' | 'snip1Rect' | 'snip2DiagRect' | 'snip2SameRect' | 'snipRoundRect'
  | 'round1Rect' | 'round2DiagRect' | 'round2SameRect' | 'ellipse' | 'triangle' | 'rtTriangle'
  | 'parallelogram' | 'trapezoid' | 'diamond' | 'pentagon' | 'hexagon' | 'heptagon' | 'octagon'
  | 'decagon' | 'dodecagon' | 'pie' | 'chord' | 'teardrop' | 'frame' | 'halfFrame' | 'corner'
  | 'diagStripe' | 'plus' | 'cross' | 'cube' | 'can' | 'foldedCorner' | 'bevel' | 'donut'
  | 'noSmoking' | 'blockArc' | 'nonIsoscelesTrapezoid' | 'pieWedge' | 'plaque'
  // Arrows
  | 'rightArrow' | 'leftArrow' | 'upArrow' | 'downArrow' | 'leftRightArrow' | 'upDownArrow'
  | 'quadArrow' | 'leftRightUpArrow' | 'bentArrow' | 'uturnArrow' | 'leftUpArrow'
  | 'bentUpArrow' | 'curvedRightArrow' | 'curvedLeftArrow' | 'curvedUpArrow' | 'curvedDownArrow'
  | 'stripedRightArrow' | 'notchedRightArrow' | 'chevron' | 'homePlate' | 'swooshArrow'
  // Arrow Callouts
  | 'rightArrowCallout' | 'leftArrowCallout' | 'upArrowCallout' | 'downArrowCallout'
  | 'leftRightArrowCallout' | 'upDownArrowCallout' | 'quadArrowCallout'
  // Stars & Banners
  | 'star4' | 'star5' | 'star6' | 'star7' | 'star8' | 'star10' | 'star12' | 'star16' | 'star24' | 'star32'
  | 'ribbon' | 'ribbon2' | 'ellipseRibbon' | 'ellipseRibbon2' | 'verticalScroll' | 'horizontalScroll'
  | 'wave' | 'doubleWave' | 'irregularSeal1' | 'irregularSeal2' | 'leftRightRibbon'
  // Callouts
  | 'wedgeRectCallout' | 'wedgeRoundRectCallout' | 'wedgeEllipseCallout'
  | 'cloudCallout' | 'borderCallout1' | 'borderCallout2' | 'borderCallout3'
  | 'accentCallout1' | 'accentCallout2' | 'accentCallout3'
  | 'accentBorderCallout1' | 'accentBorderCallout2' | 'accentBorderCallout3'
  | 'callout1' | 'callout2' | 'callout3'
  // Flowchart
  | 'flowChartProcess' | 'flowChartAlternateProcess' | 'flowChartDecision'
  | 'flowChartInputOutput' | 'flowChartPredefinedProcess' | 'flowChartInternalStorage'
  | 'flowChartDocument' | 'flowChartMultidocument' | 'flowChartTerminator'
  | 'flowChartPreparation' | 'flowChartManualInput' | 'flowChartManualOperation'
  | 'flowChartConnector' | 'flowChartOffpageConnector' | 'flowChartPunchedCard'
  | 'flowChartPunchedTape' | 'flowChartSummingJunction' | 'flowChartOr'
  | 'flowChartCollate' | 'flowChartSort' | 'flowChartExtract' | 'flowChartMerge'
  | 'flowChartOnlineStorage' | 'flowChartOfflineStorage' | 'flowChartDelay'
  | 'flowChartMagneticTape' | 'flowChartMagneticDisk' | 'flowChartMagneticDrum' | 'flowChartDisplay'
  // Connectors
  | 'line' | 'lineInv' | 'straightConnector1'
  | 'curvedConnector2' | 'curvedConnector3' | 'curvedConnector4' | 'curvedConnector5'
  | 'bentConnector2' | 'bentConnector3' | 'bentConnector4' | 'bentConnector5'
  // Action Buttons
  | 'actionButtonBackPrevious' | 'actionButtonForwardNext' | 'actionButtonBeginning'
  | 'actionButtonEnd' | 'actionButtonHome' | 'actionButtonInformation' | 'actionButtonReturn'
  | 'actionButtonDocument' | 'actionButtonSound' | 'actionButtonMovie'
  | 'actionButtonHelp' | 'actionButtonBlank'
  // Symbols & Misc
  | 'heart' | 'lightningBolt' | 'sun' | 'moon' | 'cloud' | 'arc'
  | 'bracePair' | 'bracketPair' | 'leftBrace' | 'rightBrace' | 'leftBracket' | 'rightBracket'
  | 'smileyFace' | 'funnel' | 'gear6' | 'gear9'
  | 'mathPlus' | 'mathMinus' | 'mathMultiply' | 'mathDivide' | 'mathEqual' | 'mathNotEqual'
  | 'cornerTabs' | 'squareTabs' | 'plaqueTabs'
  | 'chartPlus' | 'chartStar' | 'chartX'
  | 'leftCircularArrow' | 'leftRightCircularArrow' | 'circularArrow';

/** Coordinate value - number (inches) or percentage string */
export type Coord = number | `${number}%`;

/** Hex color code (without #) */
export type HexColor = string;

/** Theme/scheme color names */
export type ThemeColor = 'tx1' | 'tx2' | 'bg1' | 'bg2' | 'accent1' | 'accent2' | 'accent3' | 'accent4' | 'accent5' | 'accent6';

/** Color - hex code or theme color */
export type Color = HexColor | ThemeColor;

/** Margin - single value or TRBL array */
export type Margin = number | [number, number, number, number];

/** Horizontal alignment */
export type HAlign = 'left' | 'center' | 'right' | 'justify';

/** Vertical alignment */
export type VAlign = 'top' | 'middle' | 'bottom';

/** Media types */
export type MediaType = 'audio' | 'online' | 'video';

/** Chart axis tick mark styles */
export type ChartAxisTickMark = 'none' | 'inside' | 'outside' | 'cross';

/** Chart line cap styles */
export type ChartLineCap = 'flat' | 'round' | 'square';

/** Table row type */
export type TableRow = TableCell[];

/** Line dash types for shapes and lines */
export type LineDashType = 'solid' | 'dash' | 'dashDot' | 'lgDash' | 'lgDashDot' | 'lgDashDotDot' | 'sysDash' | 'sysDot';

/** Arrow head/tail types */
export type ArrowType = 'none' | 'arrow' | 'diamond' | 'oval' | 'stealth' | 'triangle';

/** Border types */
export type BorderType = 'none' | 'solid' | 'dash';

/** Bar chart direction */
export type BarDir = 'bar' | 'col';

/** Bar chart grouping */
export type BarGrouping = 'clustered' | 'stacked' | 'percentStacked';

/** 3D bar shapes */
export type Bar3DShape = 'box' | 'cylinder' | 'coneToMax' | 'pyramid' | 'pyramidToMax';

/** Radar chart styles */
export type RadarStyle = 'standard' | 'marker' | 'filled';

/** Legend positions */
export type LegendPos = 'b' | 'l' | 'r' | 't' | 'tr';

/** Data label positions */
export type DataLabelPosition = 'b' | 'bestFit' | 'ctr' | 'l' | 'r' | 't' | 'inEnd' | 'outEnd';

/** Axis display units */
export type AxisDisplayUnit = 'billions' | 'hundredMillions' | 'hundreds' | 'hundredThousands' | 'millions' | 'tenMillions' | 'tenThousands' | 'thousands' | 'trillions';

/** Text vertical orientation */
export type TextVertical = 'eaVert' | 'horz' | 'mongolianVert' | 'vert' | 'vert270' | 'wordArtVert' | 'wordArtVertRtl';

/** Image sizing types */
export type ImageSizingType = 'contain' | 'cover' | 'crop';

/** Text fit options */
export type TextFit = 'none' | 'shrink' | 'resize';

/** Underline styles */
export type UnderlineStyle = 'dash' | 'dashHeavy' | 'dashLong' | 'dashLongHeavy' | 'dbl' | 'dotDash' | 'dotDashHeavy' | 'dotDotDash' | 'dotDotDashHeavy' | 'dotted' | 'dottedHeavy' | 'heavy' | 'sng' | 'wavy' | 'wavyDbl' | 'wavyHeavy';

/** Bullet number styles */
export type BulletNumberStyle = 'alphaLcParenBoth' | 'alphaLcParenR' | 'alphaLcPeriod' | 'alphaUcParenBoth' | 'alphaUcParenR' | 'alphaUcPeriod' | 'arabicParenBoth' | 'arabicParenR' | 'arabicPeriod' | 'arabicPlain' | 'romanLcParenBoth' | 'romanLcParenR' | 'romanLcPeriod' | 'romanUcParenBoth' | 'romanUcParenR' | 'romanUcPeriod';

/** Line data symbols for charts */
export type LineDataSymbol = 'circle' | 'dash' | 'diamond' | 'dot' | 'none' | 'square' | 'triangle';

/** Standard slide layouts */
export type LayoutName = 'LAYOUT_16x9' | 'LAYOUT_16x10' | 'LAYOUT_4x3' | 'LAYOUT_WIDE' | string;

// =============================================================================
// ENUMS
// =============================================================================

export enum AlignH {
  left = 'left',
  center = 'center',
  right = 'right',
  justify = 'justify',
}

export enum AlignV {
  top = 'top',
  middle = 'middle',
  bottom = 'bottom',
}

export enum ChartType {
  area = 'area',
  bar = 'bar',
  bar3d = 'bar3D',
  bubble = 'bubble',
  bubble3d = 'bubble3D',
  doughnut = 'doughnut',
  line = 'line',
  pie = 'pie',
  radar = 'radar',
  scatter = 'scatter',
}

export enum OutputType {
  arraybuffer = 'arraybuffer',
  base64 = 'base64',
  binarystring = 'binarystring',
  blob = 'blob',
  nodebuffer = 'nodebuffer',
  uint8array = 'uint8array',
}

export enum SchemeColor {
  text1 = 'tx1',
  text2 = 'tx2',
  background1 = 'bg1',
  background2 = 'bg2',
  accent1 = 'accent1',
  accent2 = 'accent2',
  accent3 = 'accent3',
  accent4 = 'accent4',
  accent5 = 'accent5',
  accent6 = 'accent6',
}

export enum PlaceholderType {
  title = 'title',
  body = 'body',
  image = 'pic',
  chart = 'chart',
  table = 'tbl',
  media = 'media',
}

export enum SlideObjectType {
  chart = 'chart',
  hyperlink = 'hyperlink',
  image = 'image',
  media = 'media',
  online = 'online',
  placeholder = 'placeholder',
  table = 'table',
  tablecell = 'tablecell',
  text = 'text',
  notes = 'notes',
}

// =============================================================================
// CORE INTERFACES
// =============================================================================

/** Position and size properties - used by all slide objects */
export interface PositionProps {
  /** Horizontal position in inches or percentage */
  x?: Coord;
  /** Vertical position in inches or percentage */
  y?: Coord;
  /** Height in inches or percentage */
  h?: Coord;
  /** Width in inches or percentage */
  w?: Coord;
}

/** Data source - path URL or base64 data */
export interface DataOrPathProps {
  /** URL path to resource (relative or absolute) */
  path?: string;
  /** Base64-encoded data string */
  data?: string;
}

/** Border configuration */
export interface BorderProps {
  /** Border type */
  type?: 'none' | 'dash' | 'solid';
  /** Border color (hex) */
  color?: HexColor;
  /** Border thickness in points */
  pt?: number;
}

/** Hyperlink configuration */
export interface HyperlinkProps {
  /** Target slide number for internal link */
  slide?: number;
  /** External URL */
  url?: string;
  /** Hover tooltip text */
  tooltip?: string;
}

/** Shadow effect configuration */
export interface ShadowProps {
  /** Shadow type */
  type: 'outer' | 'inner' | 'none';
  /** Shadow opacity (0-1) */
  opacity?: number;
  /** Blur radius in points */
  blur?: number;
  /** Shadow angle (0-359 degrees) */
  angle?: number;
  /** Shadow offset in points */
  offset?: number;
  /** Shadow color (hex) */
  color?: HexColor;
  /** Rotate shadow with shape */
  rotateWithShape?: boolean;
}

/** Shape fill configuration */
export interface ShapeFillProps {
  /** Fill color */
  color?: Color;
  /** Transparency percentage (0-100) */
  transparency?: number;
  /** Fill type */
  type?: 'none' | 'solid';
  /** Alpha channel (0-1) */
  alpha?: number;
}

/** Shape line/stroke configuration */
export interface ShapeLineProps extends ShapeFillProps {
  /** Line width in points */
  width?: number;
  /** Line dash style */
  dashType?: 'solid' | 'dash' | 'dashDot' | 'lgDash' | 'lgDashDot' | 'lgDashDotDot' | 'sysDash' | 'sysDot';
  /** Arrow type at line start */
  beginArrowType?: 'none' | 'arrow' | 'diamond' | 'oval' | 'stealth' | 'triangle';
  /** Arrow type at line end */
  endArrowType?: 'none' | 'arrow' | 'diamond' | 'oval' | 'stealth' | 'triangle';
  /** Line dash pattern */
  lineDash?: 'solid' | 'dash' | 'dashDot' | 'lgDash' | 'lgDashDot' | 'lgDashDotDot' | 'sysDash' | 'sysDot';
  /** Line head type */
  lineHead?: 'none' | 'arrow' | 'diamond' | 'oval' | 'stealth' | 'triangle';
  /** Line tail type */
  lineTail?: 'none' | 'arrow' | 'diamond' | 'oval' | 'stealth' | 'triangle';
  /** Line size in points */
  pt?: number;
  /** Line size (alias) */
  size?: number;
}

/** Object naming for accessibility */
export interface ObjectNameProps {
  /** Object name/identifier */
  objectName?: string;
}

/** Presentation theme configuration */
export interface ThemeProps {
  /** Font for headings */
  headFontFace?: string;
  /** Font for body text */
  bodyFontFace?: string;
  /** Language code (e.g., 'en', 'he', 'zh-TW') */
  lang?: string;
}

// =============================================================================
// TEXT INTERFACES
// =============================================================================

/** Base text styling properties */
export interface TextBaseProps {
  /** Horizontal text alignment */
  align?: HAlign;
  /** Bold text */
  bold?: boolean;
  /** Append line break after text */
  breakLine?: boolean;
  /** Bullet configuration */
  bullet?: boolean | {
    /** Bullet type */
    type?: 'bullet' | 'number';
    /** Unicode character code for bullet */
    characterCode?: string;
    /** Bullet indent */
    indent?: number;
    /** Number format style */
    numberType?: 'alphaLcParenBoth' | 'alphaLcParenR' | 'alphaLcPeriod' | 'alphaUcParenBoth' | 'alphaUcParenR' | 'alphaUcPeriod' | 'arabicParenBoth' | 'arabicParenR' | 'arabicPeriod' | 'arabicPlain' | 'romanLcParenBoth' | 'romanLcParenR' | 'romanLcPeriod' | 'romanUcParenBoth' | 'romanUcParenR' | 'romanUcPeriod';
    /** Starting number */
    numberStartAt?: number;
    /** Unicode bullet code */
    code?: string;
    /** Bullet margin in points */
    marginPt?: number;
    /** Start at value */
    startAt?: number;
    /** Bullet style name */
    style?: string;
  };
  /** Text color */
  color?: Color;
  /** Font name */
  fontFace?: string;
  /** Font size in points (1-256) */
  fontSize?: number;
  /** Highlight/background color */
  highlight?: HexColor;
  /** Italic text */
  italic?: boolean;
  /** Language code for fonts */
  lang?: string;
  /** Soft line break (shift+enter) */
  softBreakBefore?: boolean;
  /** Tab stop positions */
  tabStops?: Array<{ position: number; alignment?: 'l' | 'r' | 'ctr' | 'dec' }>;
  /** Text direction */
  textDirection?: 'horz' | 'vert' | 'vert270' | 'wordArtVert';
  /** Text transparency (0-100) */
  transparency?: number;
  /** Underline configuration */
  underline?: {
    /** Underline style */
    style?: 'dash' | 'dashHeavy' | 'dashLong' | 'dashLongHeavy' | 'dbl' | 'dotDash' | 'dotDashHeavy' | 'dotDotDash' | 'dotDotDashHeavy' | 'dotted' | 'dottedHeavy' | 'heavy' | 'sng' | 'wavy' | 'wavyDbl' | 'wavyHeavy';
    /** Underline color */
    color?: Color;
  };
  /** Vertical text alignment */
  valign?: VAlign;
}

/** Text glow effect */
export interface TextGlowProps {
  /** Glow color (hex) */
  color?: HexColor;
  /** Glow opacity (0-1) */
  opacity: number;
  /** Glow size in points */
  size: number;
}

/** Complete text properties options */
export interface TextPropsOptions extends PositionProps, DataOrPathProps, TextBaseProps, ObjectNameProps {
  /** Baseline offset */
  baseline?: number;
  /** Character spacing in points (1-256) */
  charSpacing?: number;
  /** Text fit mode */
  fit?: 'none' | 'shrink' | 'resize';
  /** Background fill */
  fill?: ShapeFillProps;
  /** Flip horizontally */
  flipH?: boolean;
  /** Flip vertically */
  flipV?: boolean;
  /** Glow effect */
  glow?: TextGlowProps;
  /** Hyperlink */
  hyperlink?: HyperlinkProps;
  /** Bullet indent level (1-32) */
  indentLevel?: number;
  /** Create as PPT textbox */
  isTextBox?: boolean;
  /** Border/line styling */
  line?: ShapeLineProps;
  /** Line spacing in points (1-256) */
  lineSpacing?: number;
  /** Line spacing multiplier (0.0-9.99) */
  lineSpacingMultiple?: number;
  /** Margin/padding */
  margin?: Margin;
  /** Text outline */
  outline?: { color: Color; size: number };
  /** Paragraph space after in points */
  paraSpaceAfter?: number;
  /** Paragraph space before in points */
  paraSpaceBefore?: number;
  /** Target placeholder name */
  placeholder?: string;
  /** Corner radius for rounded rectangle */
  rectRadius?: number;
  /** Rotation in degrees (0-360) */
  rotate?: number;
  /** Right-to-left mode */
  rtlMode?: boolean;
  /** Shadow effect */
  shadow?: ShadowProps;
  /** Shape type for text container */
  shape?: SHAPE_NAME;
  /** Strikethrough */
  strike?: boolean | 'dblStrike' | 'sngStrike';
  /** Subscript text */
  subscript?: boolean;
  /** Superscript text */
  superscript?: boolean;
  /** Vertical text direction */
  vert?: 'eaVert' | 'horz' | 'mongolianVert' | 'vert' | 'vert270' | 'wordArtVert' | 'wordArtVertRtl';
  /** Text wrapping */
  wrap?: boolean;
  /** Auto-fit text to shape */
  autoFit?: boolean;
  /** Shrink text to fit */
  shrinkText?: boolean;
  /** Inset/padding in inches */
  inset?: number;
  /** Line dash style */
  lineDash?: 'solid' | 'dash' | 'dashDot' | 'lgDash' | 'lgDashDot' | 'lgDashDotDot' | 'sysDash' | 'sysDot';
  /** Line head arrow */
  lineHead?: 'none' | 'arrow' | 'diamond' | 'oval' | 'stealth' | 'triangle';
  /** Line size */
  lineSize?: number;
  /** Line tail arrow */
  lineTail?: 'none' | 'arrow' | 'diamond' | 'oval' | 'stealth' | 'triangle';
}

/** Text object with content and options */
export interface TextProps {
  /** Text content */
  text?: string;
  /** Text styling options */
  options?: TextPropsOptions;
}

/** Placeholder configuration */
export interface PlaceholderProps extends PositionProps, TextBaseProps {
  /** Placeholder unique name */
  name: string;
  /** Placeholder type */
  type: PLACEHOLDER_TYPE;
  /** Placeholder margin */
  margin?: Margin;
}

// =============================================================================
// IMAGE & MEDIA INTERFACES
// =============================================================================

/** Image properties */
export interface ImageProps extends PositionProps, DataOrPathProps, ObjectNameProps {
  /** Alt text for accessibility */
  altText?: string;
  /** Flip horizontally */
  flipH?: boolean;
  /** Flip vertically */
  flipV?: boolean;
  /** Hyperlink */
  hyperlink?: HyperlinkProps;
  /** Target placeholder name */
  placeholder?: string;
  /** Rotation in degrees (0-359) */
  rotate?: number;
  /** Round image into circle */
  rounding?: boolean;
  /** Shadow effect */
  shadow?: ShadowProps;
  /** Image sizing/cropping */
  sizing?: {
    /** Sizing type */
    type: 'contain' | 'cover' | 'crop';
    /** Container width */
    w: Coord;
    /** Container height */
    h: Coord;
    /** Crop X position (crop only) */
    x?: Coord;
    /** Crop Y position (crop only) */
    y?: Coord;
  };
  /** Image transparency (0-100) */
  transparency?: number;
}

/** Media (audio/video) properties */
export interface MediaProps extends PositionProps, DataOrPathProps, ObjectNameProps {
  /** Media type */
  type: MediaType;
  /** Cover image (base64) */
  cover?: string;
  /** File extension */
  extn?: string;
  /** YouTube/online video URL */
  link?: string;
}

// =============================================================================
// SHAPE INTERFACES
// =============================================================================

/** Shape properties */
export interface ShapeProps extends PositionProps, ObjectNameProps {
  /** Text alignment within shape */
  align?: HAlign;
  /** Arc angle range [start, end] */
  angleRange?: [number, number];
  /** Arc thickness ratio */
  arcThicknessRatio?: number;
  /** Fill styling */
  fill?: ShapeFillProps;
  /** Flip horizontally */
  flipH?: boolean;
  /** Flip vertically */
  flipV?: boolean;
  /** Hyperlink */
  hyperlink?: HyperlinkProps;
  /** Line/border styling */
  line?: ShapeLineProps;
  /** Custom shape points for freeform */
  points?: Array<
    | { x: Coord; y: Coord; moveTo?: boolean }
    | { x: Coord; y: Coord; curve: { type: 'arc'; hR: Coord; wR: Coord; stAng: number; swAng: number } }
    | { x: Coord; y: Coord; curve: { type: 'cubic'; x1: Coord; y1: Coord; x2: Coord; y2: Coord } }
    | { x: Coord; y: Coord; curve: { type: 'quadratic'; x1: Coord; y1: Coord } }
    | { close: true }
  >;
  /** Corner radius (0-1) */
  rectRadius?: number;
  /** Rotation in degrees (-360 to 360) */
  rotate?: number;
  /** Shadow effect */
  shadow?: ShadowProps;
  /** Line size in points */
  lineSize?: number;
  /** Line dash style */
  lineDash?: 'dash' | 'dashDot' | 'lgDash' | 'lgDashDot' | 'lgDashDotDot' | 'solid' | 'sysDash' | 'sysDot';
  /** Line head arrow type */
  lineHead?: 'arrow' | 'diamond' | 'none' | 'oval' | 'stealth' | 'triangle';
  /** Line tail arrow type */
  lineTail?: 'arrow' | 'diamond' | 'none' | 'oval' | 'stealth' | 'triangle';
  /** Shape name identifier */
  shapeName?: string;
}

// =============================================================================
// TABLE INTERFACES
// =============================================================================

/** Table cell properties */
export interface TableCellProps extends TextBaseProps {
  /** Auto-page character weight */
  autoPageCharWeight?: number;
  /** Auto-page line weight */
  autoPageLineWeight?: number;
  /** Cell border(s) */
  border?: BorderProps | [BorderProps, BorderProps, BorderProps, BorderProps];
  /** Column span */
  colspan?: number;
  /** Cell background fill */
  fill?: ShapeFillProps;
  /** Cell hyperlink */
  hyperlink?: HyperlinkProps;
  /** Cell margin/padding */
  margin?: Margin;
  /** Row span */
  rowspan?: number;
}

/** Table cell with content and options */
export interface TableCell {
  /** Cell text content */
  text?: string | TableCell[];
  /** Cell styling options */
  options?: TableCellProps;
}

/** Table properties */
export interface TableProps extends PositionProps, TextBaseProps, ObjectNameProps {
  /** Enable auto-paging */
  autoPage?: boolean;
  /** Auto-page character weight (-1 to 1) */
  autoPageCharWeight?: number;
  /** Auto-page line weight (-1 to 1) */
  autoPageLineWeight?: number;
  /** Repeat header on each auto-page slide */
  autoPageRepeatHeader?: boolean;
  /** Number of header rows to repeat */
  autoPageHeaderRows?: number;
  /** Y position for auto-page slides */
  autoPageSlideStartY?: number;
  /** Table border(s) */
  border?: BorderProps | [BorderProps, BorderProps, BorderProps, BorderProps];
  /** Column width(s) in inches */
  colW?: number | number[];
  /** Table background fill */
  fill?: ShapeFillProps;
  /** Cell margin/padding */
  margin?: Margin;
  /** Row height(s) in inches */
  rowH?: number | number[];
  /** Enable verbose logging */
  verbose?: boolean;
  /** Y position for new slides */
  newSlideStartY?: number;
}

/** HTML table to slides options */
export interface TableToSlidesProps extends TableProps {
  /** Add image to each slide */
  addImage?: { image: DataOrPathProps; options: PositionProps };
  /** Add shape to each slide */
  addShape?: { shapeName: SHAPE_NAME; options: ShapeProps };
  /** Add table to each slide */
  addTable?: { rows: TableRow[]; options: TableProps };
  /** Add text to each slide */
  addText?: { text: TextProps[]; options: TextPropsOptions };
  /** Master slide name */
  masterSlideName?: string;
  /** Slide margins */
  slideMargin?: Margin;
  /** Add header to each slide */
  addHeaderToEach?: boolean;
}

// =============================================================================
// CHART INTERFACES
// =============================================================================

/** Chart data series */
export interface ChartDataSeries {
  /** Series labels */
  labels?: string[] | string[][];
  /** Series name */
  name?: string;
  /** Bubble sizes (bubble charts) */
  sizes?: number[];
  /** Series values */
  values?: number[];
}

/** Chart grid line styling */
export interface ChartGridLineProps {
  /** Line cap style */
  cap?: ChartLineCap;
  /** Grid line color */
  color?: HexColor;
  /** Grid line size */
  size?: number;
  /** Grid line style */
  style?: 'solid' | 'dash' | 'dot' | 'none';
}

/** Multi-chart configuration for combo charts */
export interface ChartMultiProps {
  /** Chart type */
  type: CHART_NAME;
  /** Chart data series */
  data: ChartDataSeries[];
  /** Chart-specific options */
  options: ChartOptions;
}

/** Chart area styling */
export interface ChartAreaProps {
  /** Border configuration */
  border?: BorderProps;
  /** Fill configuration */
  fill?: ShapeFillProps;
  /** Enable rounded corners */
  roundedCorners?: boolean;
}

/** Base chart properties */
export interface ChartBaseProps {
  /** Axis position */
  axisPos?: 'b' | 'l' | 'r' | 't';
  /** Custom series colors (hex) */
  chartColors?: HexColor[];
  /** Series color opacity (1-100) */
  chartColorsOpacity?: number;
  /** Data point border */
  dataBorder?: BorderProps;
  /** How to display blank values */
  displayBlanksAs?: 'gap' | 'span' | 'zero';
  /** Inverted series colors */
  invertedColors?: HexColor[];
  /** Chart language */
  lang?: string;
  /** Chart layout position */
  layout?: PositionProps;
  /** Chart shadow */
  shadow?: ShadowProps;
  /** Show data labels */
  showLabel?: boolean;
  /** Show leader lines */
  showLeaderLines?: boolean;
  /** Show legend */
  showLegend?: boolean;
  /** Show percentages */
  showPercent?: boolean;
  /** Show series names */
  showSerName?: boolean;
  /** Show chart title */
  showTitle?: boolean;
  /** Show data values */
  showValue?: boolean;
  /** 3D perspective (1-240) */
  v3DPerspective?: number;
  /** 3D right angle axes */
  v3DRAngAx?: boolean;
  /** 3D X rotation (-90 to 90) */
  v3DRotX?: number;
  /** 3D Y rotation (0-360) */
  v3DRotY?: number;
  /** Chart area styling */
  chartArea?: ChartAreaProps;
  /** Plot area styling */
  plotArea?: { border?: BorderProps; fill?: ShapeFillProps };
  /** Chart border */
  border?: BorderProps;
  /** Chart background fill */
  fill?: HexColor;
}

/** Category axis properties */
export interface ChartCategoryAxisProps {
  /** Multiple category axes */
  catAxes?: ChartCategoryAxisProps[];
  /** Base time unit */
  catAxisBaseTimeUnit?: string;
  /** Axis crosses at value */
  catAxisCrossesAt?: number | 'autoZero';
  /** Hide category axis */
  catAxisHidden?: boolean;
  /** Label color */
  catAxisLabelColor?: string;
  /** Label font bold */
  catAxisLabelFontBold?: boolean;
  /** Label font face */
  catAxisLabelFontFace?: string;
  /** Label font italic */
  catAxisLabelFontItalic?: boolean;
  /** Label font size */
  catAxisLabelFontSize?: number;
  /** Label frequency */
  catAxisLabelFrequency?: string;
  /** Label position */
  catAxisLabelPos?: 'none' | 'low' | 'high' | 'nextTo';
  /** Label rotation (0-360) */
  catAxisLabelRotate?: number;
  /** Axis line color */
  catAxisLineColor?: string;
  /** Show axis line */
  catAxisLineShow?: boolean;
  /** Axis line size */
  catAxisLineSize?: number;
  /** Axis line style */
  catAxisLineStyle?: 'solid' | 'dash' | 'dot';
  /** Major tick mark style */
  catAxisMajorTickMark?: ChartAxisTickMark;
  /** Major time unit */
  catAxisMajorTimeUnit?: string;
  /** Major unit interval */
  catAxisMajorUnit?: number;
  /** Maximum value */
  catAxisMaxVal?: number;
  /** Minor tick mark style */
  catAxisMinorTickMark?: ChartAxisTickMark;
  /** Minor time unit */
  catAxisMinorTimeUnit?: string;
  /** Minor unit interval */
  catAxisMinorUnit?: number;
  /** Minimum value */
  catAxisMinVal?: number;
  /** Multi-level labels */
  catAxisMultiLevelLabels?: boolean;
  /** Axis orientation */
  catAxisOrientation?: 'minMax' | 'maxMin';
  /** Axis title */
  catAxisTitle?: string;
  /** Title color */
  catAxisTitleColor?: string;
  /** Title font face */
  catAxisTitleFontFace?: string;
  /** Title font size */
  catAxisTitleFontSize?: number;
  /** Title rotation */
  catAxisTitleRotate?: number;
  /** Category grid line */
  catGridLine?: ChartGridLineProps;
  /** Label format code */
  catLabelFormatCode?: string;
  /** Use secondary category axis */
  secondaryCatAxis?: boolean;
  /** Show category axis title */
  showCatAxisTitle?: boolean;
}

/** Value axis properties */
export interface ChartValueAxisProps {
  /** Use secondary value axis */
  secondaryValAxis?: boolean;
  /** Show value axis title */
  showValAxisTitle?: boolean;
  /** Multiple value axes */
  valAxes?: ChartValueAxisProps[];
  /** Axis crosses at value */
  valAxisCrossesAt?: number | 'autoZero';
  /** Display unit */
  valAxisDisplayUnit?: 'billions' | 'hundredMillions' | 'hundreds' | 'hundredThousands' | 'millions' | 'tenMillions' | 'tenThousands' | 'thousands' | 'trillions';
  /** Show display unit label */
  valAxisDisplayUnitLabel?: boolean;
  /** Hide value axis */
  valAxisHidden?: boolean;
  /** Label color */
  valAxisLabelColor?: string;
  /** Label font bold */
  valAxisLabelFontBold?: boolean;
  /** Label font face */
  valAxisLabelFontFace?: string;
  /** Label font italic */
  valAxisLabelFontItalic?: boolean;
  /** Label font size */
  valAxisLabelFontSize?: number;
  /** Label format code (e.g., '#,##0', '0%') */
  valAxisLabelFormatCode?: string;
  /** Label position */
  valAxisLabelPos?: 'none' | 'low' | 'high' | 'nextTo';
  /** Label rotation */
  valAxisLabelRotate?: number;
  /** Axis line color */
  valAxisLineColor?: string;
  /** Show axis line */
  valAxisLineShow?: boolean;
  /** Axis line size */
  valAxisLineSize?: number;
  /** Axis line style */
  valAxisLineStyle?: 'solid' | 'dash' | 'dot';
  /** Logarithmic scale base (2-99) */
  valAxisLogScaleBase?: number;
  /** Major tick mark style */
  valAxisMajorTickMark?: ChartAxisTickMark;
  /** Major unit interval */
  valAxisMajorUnit?: number;
  /** Maximum axis value */
  valAxisMaxVal?: number;
  /** Minor tick mark style */
  valAxisMinorTickMark?: ChartAxisTickMark;
  /** Minimum axis value */
  valAxisMinVal?: number;
  /** Axis orientation */
  valAxisOrientation?: 'minMax' | 'maxMin';
  /** Axis title */
  valAxisTitle?: string;
  /** Title color */
  valAxisTitleColor?: string;
  /** Title font face */
  valAxisTitleFontFace?: string;
  /** Title font size */
  valAxisTitleFontSize?: number;
  /** Title rotation */
  valAxisTitleRotate?: number;
  /** Value grid line */
  valGridLine?: ChartGridLineProps;
  /** Value label format code */
  valLabelFormatCode?: string;
}

/** Bar chart specific properties */
export interface ChartBarProps {
  /** 3D bar shape */
  bar3DShape?: 'box' | 'cylinder' | 'coneToMax' | 'pyramid' | 'pyramidToMax';
  /** Bar direction */
  barDir?: 'bar' | 'col';
  /** Gap depth percentage */
  barGapDepthPct?: number;
  /** Gap width percentage (0-500) */
  barGapWidthPct?: number;
  /** Bar grouping */
  barGrouping?: 'clustered' | 'stacked' | 'percentStacked';
  /** Bar overlap percentage (-100 to 100) */
  barOverlapPct?: number;
}

/** Doughnut chart specific properties */
export interface ChartDoughnutProps {
  /** Disable data effects */
  dataNoEffects?: boolean;
  /** Hole size percentage (0-90) */
  holeSize?: number;
}

/** Line chart specific properties */
export interface ChartLineProps {
  /** Line cap style */
  lineCap?: ChartLineCap;
  /** Line dash style */
  lineDash?: 'dash' | 'dashDot' | 'lgDash' | 'lgDashDot' | 'lgDashDotDot' | 'solid' | 'sysDash' | 'sysDot';
  /** Data point marker symbol */
  lineDataSymbol?: 'circle' | 'dash' | 'diamond' | 'dot' | 'none' | 'square' | 'triangle';
  /** Marker line color */
  lineDataSymbolLineColor?: string;
  /** Marker line size */
  lineDataSymbolLineSize?: number;
  /** Marker symbol size */
  lineDataSymbolSize?: number;
  /** Line thickness */
  lineSize?: number;
  /** Smooth line curves */
  lineSmooth?: boolean;
}

/** Pie chart specific properties */
export interface ChartPieProps {
  /** Disable data effects */
  dataNoEffects?: boolean;
  /** First slice angle (0-360) */
  firstSliceAng?: number;
}

/** Radar chart specific properties */
export interface ChartRadarProps {
  /** Radar chart style */
  radarStyle?: 'standard' | 'marker' | 'filled';
}

/** Data label properties */
export interface ChartDataLabelProps {
  /** Use background colors for labels */
  dataLabelBkgrdColors?: boolean;
  /** Label text color */
  dataLabelColor?: string;
  /** Label font bold */
  dataLabelFontBold?: boolean;
  /** Label font face */
  dataLabelFontFace?: string;
  /** Label font italic */
  dataLabelFontItalic?: boolean;
  /** Label font size */
  dataLabelFontSize?: number;
  /** Label number format code */
  dataLabelFormatCode?: string;
  /** Scatter chart label format */
  dataLabelFormatScatter?: 'custom' | 'customXY' | 'XY';
  /** Label position */
  dataLabelPosition?: 'b' | 'bestFit' | 'ctr' | 'l' | 'r' | 't' | 'inEnd' | 'outEnd';
}

/** Data table properties */
export interface ChartDataTableProps {
  /** Data table font size */
  dataTableFontSize?: number;
  /** Data table format code */
  dataTableFormatCode?: string;
  /** Show data table */
  showDataTable?: boolean;
  /** Show horizontal borders */
  showDataTableHorzBorder?: boolean;
  /** Show legend keys */
  showDataTableKeys?: boolean;
  /** Show outline */
  showDataTableOutline?: boolean;
  /** Show vertical borders */
  showDataTableVertBorder?: boolean;
}

/** Legend properties */
export interface ChartLegendProps {
  /** Legend text color */
  legendColor?: string;
  /** Legend font face */
  legendFontFace?: string;
  /** Legend font size */
  legendFontSize?: number;
  /** Legend position */
  legendPos?: 'b' | 'l' | 'r' | 't' | 'tr';
}

/** Chart title properties */
export interface ChartTitleProps extends TextBaseProps {
  /** Chart title text */
  title?: string;
  /** Title alignment */
  titleAlign?: string;
  /** Title bold */
  titleBold?: boolean;
  /** Title color */
  titleColor?: string;
  /** Title font face */
  titleFontFace?: string;
  /** Title font size */
  titleFontSize?: number;
  /** Title position */
  titlePos?: { x: number; y: number };
  /** Title rotation */
  titleRotate?: number;
}

/** Complete chart options - combines all chart property interfaces */
export interface ChartOptions extends
  ChartBaseProps,
  ChartCategoryAxisProps,
  ChartValueAxisProps,
  ChartBarProps,
  ChartDoughnutProps,
  ChartLineProps,
  ChartPieProps,
  ChartRadarProps,
  ChartDataLabelProps,
  ChartDataTableProps,
  ChartLegendProps,
  ChartTitleProps,
  ObjectNameProps,
  ChartGridLineProps,
  PositionProps {
  /** Alt text for accessibility */
  altText?: string;
}

// =============================================================================
// PRESENTATION & SLIDE INTERFACES
// =============================================================================

/** Write base properties */
export interface WriteBaseProps {
  /** Enable ZIP compression */
  compression?: boolean;
}

/** Write output properties */
export interface WriteProps extends WriteBaseProps {
  /** Output type */
  outputType?: WRITE_OUTPUT_TYPE;
}

/** Write file properties */
export interface WriteFileProps extends WriteBaseProps {
  /** Output file name */
  fileName?: string;
}

/** Section properties */
export interface SectionProps {
  /** Section title */
  title: string;
  /** Section order */
  order?: number;
}

/** Presentation layout dimensions */
export interface PresLayout {
  /** Layout name */
  name: string;
  /** Width in inches */
  width: number;
  /** Height in inches */
  height: number;
}

/** Slide number properties */
export interface SlideNumberProps extends PositionProps, TextBaseProps {
  /** Margin */
  margin?: Margin;
}

/** Background properties */
export interface BackgroundProps extends DataOrPathProps, ShapeFillProps {
  /** Background fill color (hex) */
  fill?: HexColor;
  /** Background image source */
  src?: string;
}

/** Slide master definition properties */
export interface SlideMasterProps {
  /** Master slide title (unique name) */
  title: string;
  /** Background configuration */
  background?: BackgroundProps;
  /** Slide margins */
  margin?: Margin;
  /** Slide number configuration */
  slideNumber?: SlideNumberProps;
  /** Slide objects (shapes, images, text, etc.) */
  objects?: Array<
    | { chart: ChartOptions }
    | { image: ImageProps }
    | { line: ShapeProps }
    | { rect: ShapeProps }
    | { text: TextProps }
    | { placeholder: { options: PlaceholderProps; text?: string } }
  >;
  /** Legacy background property */
  bkgd?: string | BackgroundProps;
}

/** Add slide options */
export interface AddSlideProps {
  /** Master slide name to use */
  masterName?: string;
  /** Section title to assign */
  sectionTitle?: string;
}

// =============================================================================
// SLIDE CLASS
// =============================================================================

/** Slide object with all methods */
export interface Slide {
  /** Slide background */
  background: BackgroundProps;
  /** Default text color */
  color: HexColor;
  /** Hide slide in presentation */
  hidden: boolean;
  /** Slide number configuration */
  slideNumber: SlideNumberProps;
  /** Auto-paged slides array */
  newAutoPagedSlides: Slide[];
  /** Legacy background property */
  bkgd: string;

  /**
   * Add chart to slide
   * @param type - Chart type or array of chart types (combo)
   * @param data - Chart data series
   * @param options - Chart options
   * @returns Slide instance for chaining
   */
  addChart(type: CHART_NAME | ChartMultiProps[], data: ChartDataSeries[], options?: ChartOptions): Slide;

  /**
   * Add image to slide
   * @param options - Image options including path/data and position
   * @returns Slide instance for chaining
   */
  addImage(options: ImageProps): Slide;

  /**
   * Add media (audio/video) to slide
   * @param options - Media options
   * @returns Slide instance for chaining
   */
  addMedia(options: MediaProps): Slide;

  /**
   * Add speaker notes to slide
   * @param notes - Notes text content
   * @returns Slide instance for chaining
   */
  addNotes(notes: string): Slide;

  /**
   * Add shape to slide
   * @param shapeName - Shape type name
   * @param options - Shape options
   * @returns Slide instance for chaining
   */
  addShape(shapeName: SHAPE_NAME, options?: ShapeProps): Slide;

  /**
   * Add table to slide
   * @param tableRows - Array of table rows
   * @param options - Table options
   * @returns Slide instance for chaining
   */
  addTable(tableRows: TableRow[], options?: TableProps): Slide;

  /**
   * Add text to slide
   * @param text - Text content or array of text objects
   * @param options - Text options
   * @returns Slide instance for chaining
   */
  addText(text: string | TextProps[], options?: TextPropsOptions): Slide;
}

// =============================================================================
// MAIN CLASS
// =============================================================================

/**
 * PptxGenJS - PowerPoint Generator for JavaScript
 *
 * Creates standards-compliant Open Office XML (OOXML) .pptx files
 * compatible with PowerPoint, Keynote, LibreOffice Impress, and Google Slides.
 *
 * @example
 * ```typescript
 * import pptxgen from "pptxgenjs";
 *
 * const pres = new pptxgen();
 * const slide = pres.addSlide();
 * slide.addText("Hello World!", { x: 1, y: 1, fontSize: 24 });
 * pres.writeFile({ fileName: "Demo.pptx" });
 * ```
 */
declare class PptxGenJS {
  /** Library version */
  readonly version: string;
  /** Current presentation layout */
  readonly presLayout: PresLayout;
  /** Horizontal alignment enum */
  readonly AlignH: typeof AlignH;
  /** Vertical alignment enum */
  readonly AlignV: typeof AlignV;
  /** Chart type enum */
  readonly ChartType: typeof ChartType;
  /** Output type enum */
  readonly OutputType: typeof OutputType;
  /** Scheme color enum */
  readonly SchemeColor: typeof SchemeColor;
  /** Shape type enum */
  readonly ShapeType: Record<string, SHAPE_NAME>;
  /** Placeholder type enum */
  readonly PlaceholderType: typeof PlaceholderType;

  /** Presentation layout name */
  layout: string;
  /** Right-to-left mode */
  rtlMode: boolean;
  /** Author metadata */
  author: string;
  /** Company metadata */
  company: string;
  /** Revision metadata */
  revision: string;
  /** Subject metadata */
  subject: string;
  /** Theme configuration */
  theme: ThemeProps;
  /** Title metadata */
  title: string;

  /**
   * Generate presentation as Node stream
   * @param props - Write options
   * @returns Promise resolving to stream data
   */
  stream(props?: WriteBaseProps): Promise<string | ArrayBuffer | Blob | Uint8Array>;

  /**
   * Generate presentation in specified format
   * @param props - Write options including output type
   * @returns Promise resolving to presentation data
   */
  write(props?: WriteProps): Promise<string | ArrayBuffer | Blob | Uint8Array>;

  /**
   * Save presentation to file
   * @param props - Write options including file name
   * @returns Promise resolving to file name
   */
  writeFile(props?: WriteFileProps): Promise<string>;

  /**
   * Add a section to the presentation
   * @param props - Section properties
   */
  addSection(props: SectionProps): void;

  /**
   * Add a new slide to the presentation
   * @param props - Slide options or master name
   * @returns New Slide instance
   */
  addSlide(props?: AddSlideProps | string): Slide;

  /**
   * Define a custom layout
   * @param layout - Layout definition with name and dimensions
   */
  defineLayout(layout: PresLayout): void;

  /**
   * Define a slide master/template
   * @param props - Slide master properties
   */
  defineSlideMaster(props: SlideMasterProps): void;

  /**
   * Convert HTML table to slides
   * @param eleId - HTML table element ID
   * @param props - Conversion options
   */
  tableToSlides(eleId: string, props?: TableToSlidesProps): void;
}

export default PptxGenJS;
export { PptxGenJS };
