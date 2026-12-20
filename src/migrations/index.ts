import * as migration_20260824_152959_add_ach_location_stories from './20260824_152959_add_ach_location_stories';
import * as migration_20261214_221600_megacities_schema_and_tiers from './20261214_221600_megacities_schema_and_tiers';
import * as migration_20261214_230500_megacities_tier_availability_fixes from './20261214_230500_megacities_tier_availability_fixes';
import * as migration_20261215_140600_users_api_key_and_reader_role from './20261215_140600_users_api_key_and_reader_role';

export const migrations = [
  {
    up: migration_20260824_152959_add_ach_location_stories.up,
    down: migration_20260824_152959_add_ach_location_stories.down,
    name: '20260824_152959_add_ach_location_stories',
  },
  {
    up: migration_20261214_221600_megacities_schema_and_tiers.up,
    down: migration_20261214_221600_megacities_schema_and_tiers.down,
    name: '20261214_221600_megacities_schema_and_tiers',
  },
  {
    up: migration_20261214_230500_megacities_tier_availability_fixes.up,
    down: migration_20261214_230500_megacities_tier_availability_fixes.down,
    name: '20261214_230500_megacities_tier_availability_fixes',
  },
  {
    up: migration_20261215_140600_users_api_key_and_reader_role.up,
    down: migration_20261215_140600_users_api_key_and_reader_role.down,
    name: '20261215_140600_users_api_key_and_reader_role',
  },
]
