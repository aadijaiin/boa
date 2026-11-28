import { SCENE_MARKUP } from "./scene-markup";

export function MeadowScene() {
  return (
    <svg
      viewBox="0 0 320 180"
      preserveAspectRatio="xMidYMax slice"
      shapeRendering="crispEdges"
      className="absolute inset-0 size-full"
      aria-hidden
      dangerouslySetInnerHTML={{ __html: SCENE_MARKUP }}
    />
  );
}
