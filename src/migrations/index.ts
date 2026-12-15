import * as migration_20260714_073818_initial from './20260714_073818_initial';
import * as migration_20261006_141717_payload_3_90 from './20261006_141717_payload_3_90';
import * as migration_20261015_071124_mcp_api_keys from './20261015_071124_mcp_api_keys';
import * as migration_20261015_091114_content_history from './20261015_091114_content_history';
import * as migration_20261030_123101_media_objectkey from './20261030_123101_media_objectkey';
import * as migration_20261201_091903_seo_marketing from './20261201_091903_seo_marketing';
import * as migration_20261211_084011_content_seo_tab from './20261211_084011_content_seo_tab';
import * as migration_20261211_092630_company_type_geo from './20261211_092630_company_type_geo';
import * as migration_20261215_075935_users_api_key from './20261215_075935_users_api_key';

export const migrations = [
  {
    up: migration_20260714_073818_initial.up,
    down: migration_20260714_073818_initial.down,
    name: '20260714_073818_initial',
  },
  {
    up: migration_20261006_141717_payload_3_90.up,
    down: migration_20261006_141717_payload_3_90.down,
    name: '20261006_141717_payload_3_90',
  },
  {
    up: migration_20261015_071124_mcp_api_keys.up,
    down: migration_20261015_071124_mcp_api_keys.down,
    name: '20261015_071124_mcp_api_keys',
  },
  {
    up: migration_20261015_091114_content_history.up,
    down: migration_20261015_091114_content_history.down,
    name: '20261015_091114_content_history',
  },
  {
    up: migration_20261030_123101_media_objectkey.up,
    down: migration_20261030_123101_media_objectkey.down,
    name: '20261030_123101_media_objectkey',
  },
  {
    up: migration_20261201_091903_seo_marketing.up,
    down: migration_20261201_091903_seo_marketing.down,
    name: '20261201_091903_seo_marketing',
  },
  {
    up: migration_20261211_084011_content_seo_tab.up,
    down: migration_20261211_084011_content_seo_tab.down,
    name: '20261211_084011_content_seo_tab',
  },
  {
    up: migration_20261211_092630_company_type_geo.up,
    down: migration_20261211_092630_company_type_geo.down,
    name: '20261211_092630_company_type_geo',
  },
  {
    up: migration_20261215_075935_users_api_key.up,
    down: migration_20261215_075935_users_api_key.down,
    name: '20261215_075935_users_api_key'
  },
];
