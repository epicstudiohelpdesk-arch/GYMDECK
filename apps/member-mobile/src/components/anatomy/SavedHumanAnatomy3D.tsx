/**
 * GymDeck Member Mobile — Saved 3D Human Anatomy Model Archive
 *
 * Safely preserves the complete 3D Z-Anatomy human muscular system integration
 * (`Anatomy3DViewer`, `ANATOMY_MESH_CATALOG`, `AnatomyHomeSection`, `BodyTrackerHero`,
 * and biological muscle-to-exercise dataset resolvers) in one dedicated module
 * for future dashboard or atlas integration without touching underlying 3D assets.
 *
 * Underlying GLB & Backend Assets (untouched):
 *  - backend/assets/anatomy/male-mobile.glb
 *  - backend/assets/anatomy/male.glb
 *  - backend/assets/anatomy/manifest.json
 *  - apps/member-mobile/src/assets/anatomyMeshMap.ts
 *  - apps/member-mobile/src/components/Anatomy3DViewer.tsx
 *
 * Usage later on any screen:
 *   import { SavedHumanAnatomy3D } from '../components/anatomy/SavedHumanAnatomy3D';
 *   <SavedHumanAnatomy3D width={width} ... />
 */

import React from 'react';
import { Anatomy3DViewer } from '../Anatomy3DViewer';
import { AnatomyHomeSection } from '../home/AnatomyHomeSection';
import {
  ANATOMY_FILTER_CHIPS,
  MUSCLE_ANATOMY_META,
  getExercisesForMuscleGroup,
  resolveMuscleMeta,
} from '../home/anatomyHomeData';
import { BodyTrackerHero, type TrackerMuscleId } from '../BodyTrackerHero';
import { ANATOMY_MESH_CATALOG, type AnatomyMeshInfo } from '../../assets/anatomyMeshMap';

export type SavedHumanAnatomy3DProps = React.ComponentProps<typeof AnatomyHomeSection>;

/**
 * Self-contained 3D Human Anatomy card + interactive muscle selector archived
 * safely for re-enabling on Home or any dedicated atlas screen later.
 */
export const SavedHumanAnatomy3D: React.FC<SavedHumanAnatomy3DProps> = (props) => {
  return <AnatomyHomeSection {...props} />;
};

export {
  Anatomy3DViewer,
  AnatomyHomeSection,
  BodyTrackerHero,
  ANATOMY_MESH_CATALOG,
  ANATOMY_FILTER_CHIPS,
  MUSCLE_ANATOMY_META,
  getExercisesForMuscleGroup,
  resolveMuscleMeta,
};
export type { TrackerMuscleId, AnatomyMeshInfo };
