/* Проверка запуска сценариев: фильтр может выбрать несколько сценариев,
   но каждый из них должен исполняться в отдельном процессе. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const runner = fileURLToPath(new URL('./scenarios.mjs', import.meta.url));
function run(...args) {
  const result = spawnSync(process.execPath, [runner, ...args], { encoding: 'utf8', timeout: 30000 });
  assert.ifError(result.error);
  return result;
}

const filtered = run('страница записок:');
assert.equal(filtered.status, 0, filtered.stderr);
assert.equal(filtered.stderr, '', 'при успешном запуске не должно быть ошибок');
assert.match(filtered.stdout, /Сценарии интерфейса: 2 из 2/);

const missing = run('несуществующий сценарий');
assert.notEqual(missing.status, 0, 'несуществующий фильтр не должен проходить');
assert.match(missing.stderr, /Не найдено сценариев/);

const missingChild = run('--single', 'несуществующий сценарий');
assert.notEqual(missingChild.status, 0, 'несуществующий дочерний сценарий не должен проходить');
assert.match(missingChild.stderr, /Сценарий не найден/);
console.log('✓ Проверка запуска и фильтрации сценариев.');
