import { useState } from 'react';
import SuiteShell from '../components/shared/SuiteShell';
import StorageBenchPanel from '../components/storage/StorageBenchPanel';
import StorageQuotaPanel from '../components/storage/StorageQuotaPanel';

const TESTS = [
  { id: 'benchmark', name: 'OPFS Benchmark' },
  { id: 'quota', name: 'Quota & Persistence' },
];

export default function StorageDiagPage() {
  const [active, setActive] = useState('benchmark');

  return (
    <SuiteShell
      title="Storage"
      lede="Sandboxed browser storage throughput (OPFS / IndexedDB) and origin quota estimate."
      label="Storage diagnostics"
      tests={TESTS}
      active={active}
      onSelect={setActive}
    >
      {active === 'benchmark' ? <StorageBenchPanel /> : <StorageQuotaPanel />}
    </SuiteShell>
  );
}
