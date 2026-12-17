import electron from 'electron';
import fs from 'node:fs';

const props = Object.getOwnPropertyNames(electron);
const proto = Object.getPrototypeOf(electron);
const protoProps = proto ? Object.getOwnPropertyNames(proto) : [];

fs.writeFileSync('c:/Users/HP/Downloads/karajgikar jwellers/karajgikar jwellers/updated/scratch/esm_props.json', JSON.stringify({
  props: props,
  protoProps: protoProps,
  electronString: String(electron),
  desc: Object.getOwnPropertyDescriptors(electron)
}, null, 2));

