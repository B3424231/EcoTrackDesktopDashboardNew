const PocketBase = require('pocketbase/cjs');
const pb = new PocketBase('http://127.0.0.1:8090');

async function setup() {
  try {
    // ── Auth ────────────────────────────────────────────────────────────
    try {
      await pb.collection('_superusers').authWithPassword('admin@ecotrack.com', 'ecotrack1234');
      console.log('Logged in as existing admin.');
    } catch (err) {
      console.log('Creating new admin...');
      try {
        await pb.collection('_superusers').create({
          email: 'admin@ecotrack.com',
          password: 'ecotrack1234',
          passwordConfirm: 'ecotrack1234'
        });
        await pb.collection('_superusers').authWithPassword('admin@ecotrack.com', 'ecotrack1234');
      } catch (e2) {
        try {
          await pb.admins.create({
            email: 'admin@ecotrack.com',
            password: 'ecotrack1234',
            passwordConfirm: 'ecotrack1234'
          });
          await pb.admins.authWithPassword('admin@ecotrack.com', 'ecotrack1234');
        } catch (e3) {
          console.log('Could not create admin account. Proceeding anyway.');
        }
      }
    }

    console.log('Creating collections...\n');

    // ── Collection Definitions (in dependency order) ──────────────────
    // 1. administrators  (Auth collection – no FK dependencies)
    // 2. rooms           (depends on administrators)
    // 3. nodes           (depends on rooms)
    // 4. telemetry       (depends on nodes)
    // 5. rules           (depends on rooms, administrators)
    // 6. rule_nodes      (depends on rules, nodes)
    // 7. notifications   (depends on rooms, administrators)
    // 8. system_config   (no FK dependencies)

    const collections = [
      // ── 1. ADMINISTRATORS (Auth Collection) ──────────────────────────
      {
        name: 'administrators',
        type: 'auth',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        passwordAuth: {
          enabled: true,
          identityFields: ['username']
        },
        indexes: [
          'CREATE UNIQUE INDEX `idx_username` ON `administrators` (`username`)'
        ],
        fields: [
          { name: 'username', type: 'text', required: true, max: 50 },
          { name: 'role', type: 'text', required: true },
          { name: 'is_active', type: 'bool', required: true },
          { name: 'last_login', type: 'date', required: false }
        ]
      },

      // ── 1.5 BUILDINGS ────────────────────────────────────────────────
      {
        name: 'buildings',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'admin_id', type: 'relation', required: false, collectionId: '__administrators__', maxSelect: 1 }
        ]
      },

      // ── 1.6 FLOORS ────────────────────────────────────────────────
      {
        name: 'floors',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'building_id', type: 'relation', required: true, collectionId: '__buildings__', maxSelect: 1 }
        ]
      },

      // ── 2. ROOMS ─────────────────────────────────────────────────────
      {
        name: 'rooms',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          { name: 'floor_id', type: 'relation', required: false, collectionId: '__floors__', maxSelect: 1 },
          { name: 'admin_id', type: 'relation', required: false, collectionId: '__administrators__', maxSelect: 1 },
          { name: 'name', type: 'text', required: true },
          { name: 'node_limit', type: 'number', required: true }
        ]
      },

      // ── 3. NODES ─────────────────────────────────────────────────────
      {
        name: 'nodes',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'status', type: 'text', required: true },
          { name: 'temp', type: 'number', required: false },
          { name: 'pressure', type: 'number', required: false },
          { name: 'rssi', type: 'number', required: false },
          { name: 'battery', type: 'number', required: false },
          { name: 'wake_time', type: 'text', required: false },
          { name: 'sleep_time', type: 'text', required: false },
          { name: 'interval_val', type: 'number', required: false },
          { name: 'interval_unit', type: 'text', required: false },
          { name: 'room_id', type: 'relation', required: false, collectionId: '__rooms__', maxSelect: 1 }
        ]
      },

      // ── 4. TELEMETRY ─────────────────────────────────────────────────
      {
        name: 'telemetry',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          { name: 'node_id', type: 'relation', required: true, collectionId: '__nodes__', maxSelect: 1 },
          { name: 'temperature', type: 'number', required: true },
          { name: 'pressure', type: 'number', required: true },
          { name: 'rssi', type: 'number', required: true },
          { name: 'battery', type: 'number', required: true },
          { name: 'status', type: 'text', required: true }
        ]
      },

      // ── 5. RULES ─────────────────────────────────────────────────────
      {
        name: 'rules',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          { name: 'type', type: 'text', required: true },
          { name: 'condition', type: 'text', required: true },
          { name: 'value', type: 'number', required: true },
          { name: 'unit', type: 'text', required: true },
          { name: 'enabled', type: 'bool', required: false },
          { name: 'message', type: 'text', required: true },
          { name: 'duration', type: 'number', required: false },
          { name: 'start_date', type: 'text', required: false },
          { name: 'start_time', type: 'text', required: false },
          { name: 'end_date', type: 'text', required: false },
          { name: 'end_time', type: 'text', required: false },
          { name: 'room_id', type: 'relation', required: false, collectionId: '__rooms__', maxSelect: 1 },
          { name: 'admin_id', type: 'relation', required: false, collectionId: '__administrators__', maxSelect: 1 }
        ]
      },

      // ── 6. RULE_NODES (Junction Table) ────────────────────────────────
      {
        name: 'rule_nodes',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          { name: 'rule_id', type: 'relation', required: true, collectionId: '__rules__', maxSelect: 1 },
          { name: 'node_id', type: 'relation', required: true, collectionId: '__nodes__', maxSelect: 1 }
        ]
      },

      // ── 7. NOTIFICATIONS ─────────────────────────────────────────────
      {
        name: 'notifications',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          { name: 'date', type: 'text', required: true },
          { name: 'time', type: 'text', required: true },
          { name: 'content', type: 'text', required: true },
          { name: 'triggered', type: 'bool', required: false },
          { name: 'room_id', type: 'relation', required: true, collectionId: '__rooms__', maxSelect: 1 },
          { name: 'admin_id', type: 'relation', required: false, collectionId: '__administrators__', maxSelect: 1 }
        ]
      },

      // ── 8. SYSTEM_CONFIG (Singleton) ──────────────────────────────────
      {
        name: 'system_config',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          { name: 'optimal_temp', type: 'number', required: true },
          { name: 'ac_eco', type: 'number', required: true },
          { name: 'ac_cool', type: 'number', required: true },
          { name: 'ac_cold', type: 'number', required: true },
          { name: 'diag_temp_critical', type: 'number', required: true },
          { name: 'diag_temp_warning', type: 'number', required: true },
          { name: 'diag_voltage_critical', type: 'number', required: true },
          { name: 'diag_voltage_warning', type: 'number', required: true },
          { name: 'diag_rssi_poor', type: 'number', required: true },
          { name: 'power_sleep_hours', type: 'number', required: true },
          { name: 'power_active_draw_ma', type: 'number', required: true },
          { name: 'power_sleep_draw_ma', type: 'number', required: true }
        ]
      }
    ];

    // ── Resolve relation collectionIds ─────────────────────────────────
    // PocketBase requires the actual collection ID (not name) for relation
    // fields. We create collections in dependency order and resolve the
    // placeholder IDs (e.g. __rooms__) after each creation.

    const collectionIdMap = {};

    // Delete existing collections in reverse dependency order
    const reverseColls = [...collections].reverse();
    for (const col of reverseColls) {
      try {
        const existing = await pb.collections.getFirstListItem(`name="${col.name}"`);
        await pb.collections.delete(existing.id);
        console.log(`  ✗ Deleted existing collection: ${col.name}`);
      } catch (err) { 
        try {
           await pb.collections.delete(col.name);
        } catch(e) {}
      }
    }

    for (const col of collections) {
      // Replace placeholder collectionIds with real IDs
      for (const field of col.fields) {
        if (field.type === 'relation' && field.collectionId) {
          const placeholder = field.collectionId;
          const refName = placeholder.replace(/__/g, '');
          if (collectionIdMap[refName]) {
            field.collectionId = collectionIdMap[refName];
          } else {
            // PocketBase also accepts collection name in some versions
            field.collectionId = refName;
          }
        }
      }

      // Inject created/updated autodate fields for v0.23+ compatibility
      if (!col.fields.find(f => f.name === 'created')) {
        col.fields.push({ id: 'autodate_created', name: 'created', type: 'autodate', onCreate: true, onUpdate: false });
      }
      if (!col.fields.find(f => f.name === 'updated')) {
        col.fields.push({ id: 'autodate_updated', name: 'updated', type: 'autodate', onCreate: true, onUpdate: true });
      }

      try {
        const created = await pb.collections.create(col);
        collectionIdMap[col.name] = created.id;
        console.log(`  ✓ Created collection: ${col.name} (id: ${created.id})`);
      } catch (err) {
        if (err.status === 400 && err.response?.data?.name?.code === 'validation_not_unique') {
          console.log(`  ⚠ Collection ${col.name} already exists.`);
        } else {
          console.log(`  ✗ Error creating ${col.name}:`, err.message, JSON.stringify(err.response, null, 2));
        }
      }
    }

    // ── Seed default system_config row ─────────────────────────────────
    try {
      const existing = await pb.collection('system_config').getFullList();
      if (existing.length === 0) {
        await pb.collection('system_config').create({
          optimal_temp: 25.0,
          ac_eco: 28.0,
          ac_cool: 24.0,
          ac_cold: 20.0,
          diag_temp_critical: 40.0,
          diag_temp_warning: 35.0,
          diag_voltage_critical: 2.5,
          diag_voltage_warning: 3.0,
          diag_rssi_poor: -80.0,
          power_sleep_hours: 8,
          power_active_draw_ma: 150,
          power_sleep_draw_ma: 10
        });
        console.log('\n  ✓ Seeded default system_config row');
      }
    } catch (err) {
      console.log('  ⚠ Could not seed system_config:', err.message);
    }

    console.log('\n✅ Setup complete!');
    console.log('\nCollections created:');
    Object.entries(collectionIdMap).forEach(([name, id]) => {
      console.log(`  ${name}: ${id}`);
    });

  } catch (err) {
    console.error('Setup failed:', err.message, err.response);
  }
}

setup();
