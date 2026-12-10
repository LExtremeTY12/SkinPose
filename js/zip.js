"use strict";

// PNG files are already compressed, so the ZIP stores them verbatim.
const Zip = (() => {
  const table = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    return value;
  });

  function checksum(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ table[(crc ^ byte) & 255];
    return (crc ^ 0xffffffff) >>> 0;
  }

  function header(length, signature) {
    const view = new DataView(new ArrayBuffer(length));
    view.setUint32(0, signature, true);
    return view;
  }

  function pack(files) {
    const contents = [], directory = [];
    let offset = 0, directorySize = 0;
    const encode = new TextEncoder();
    for (const { name, bytes } of files) {
      const file = encode.encode(name);
      const crc = checksum(bytes);
      const local = header(30, 0x04034b50);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x800, true);
      local.setUint16(12, 0x21, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, bytes.length, true);
      local.setUint32(22, bytes.length, true);
      local.setUint16(26, file.length, true);
      contents.push(local.buffer, file, bytes);
      const entry = header(46, 0x02014b50);
      entry.setUint16(4, 20, true);
      entry.setUint16(6, 20, true);
      entry.setUint16(8, 0x800, true);
      entry.setUint16(14, 0x21, true);
      entry.setUint32(16, crc, true);
      entry.setUint32(20, bytes.length, true);
      entry.setUint32(24, bytes.length, true);
      entry.setUint16(28, file.length, true);
      entry.setUint32(42, offset, true);
      directory.push(entry.buffer, file);
      directorySize += entry.byteLength + file.length;
      offset += local.byteLength + file.length + bytes.length;
    }
    const end = header(22, 0x06054b50);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, directorySize, true);
    end.setUint32(16, offset, true);
    return new Blob([...contents, ...directory, end.buffer], { type: "application/zip" });
  }

  return { pack };
})();
