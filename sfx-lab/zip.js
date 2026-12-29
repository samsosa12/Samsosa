/* FOLEY LAB — zip.js
 * Tiny store-mode (uncompressed) ZIP writer with CRC-32. No dependencies.
 * WAV files are already compressed-less PCM, so store mode loses nothing
 * and works cleanly with iOS Files / desktop unzip.
 */
(function (global) {
  'use strict';

  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function dosDateTime(date) {
    var y = Math.max(1980, date.getFullYear());
    var time = ((date.getHours() & 31) << 11) | ((date.getMinutes() & 63) << 5) | (((date.getSeconds() / 2) | 0) & 31);
    var day = (((y - 1980) & 127) << 9) | (((date.getMonth() + 1) & 15) << 5) | (date.getDate() & 31);
    return { time: time, day: day };
  }

  /** files: [{ name: 'foley-hit-01.wav', data: Uint8Array }] -> Uint8Array (zip) */
  function createZip(files, when) {
    var enc = new TextEncoder();
    var dt = dosDateTime(when || new Date());
    var entries = files.map(function (f) {
      var name = enc.encode(f.name);
      var data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
      return { name: name, data: data, crc: crc32(data), offset: 0 };
    });
    var localSize = 0, cdSizeTotal = 0, i, e;
    for (i = 0; i < entries.length; i++) {
      e = entries[i];
      localSize += 30 + e.name.length + e.data.length;
      cdSizeTotal += 46 + e.name.length;
    }
    var out = new Uint8Array(localSize + cdSizeTotal + 22);
    var dv = new DataView(out.buffer);
    var off = 0;
    for (i = 0; i < entries.length; i++) {
      e = entries[i];
      e.offset = off;
      dv.setUint32(off, 0x04034b50, true); off += 4;   // local header signature
      dv.setUint16(off, 20, true); off += 2;           // version needed
      dv.setUint16(off, 0x0800, true); off += 2;       // flags (UTF-8 names)
      dv.setUint16(off, 0, true); off += 2;            // method: store
      dv.setUint16(off, dt.time, true); off += 2;
      dv.setUint16(off, dt.day, true); off += 2;
      dv.setUint32(off, e.crc, true); off += 4;
      dv.setUint32(off, e.data.length, true); off += 4;
      dv.setUint32(off, e.data.length, true); off += 4;
      dv.setUint16(off, e.name.length, true); off += 2;
      dv.setUint16(off, 0, true); off += 2;            // extra len
      out.set(e.name, off); off += e.name.length;
      out.set(e.data, off); off += e.data.length;
    }
    var cdStart = off;
    for (i = 0; i < entries.length; i++) {
      e = entries[i];
      dv.setUint32(off, 0x02014b50, true); off += 4;   // central dir signature
      dv.setUint16(off, 20, true); off += 2;           // version made by
      dv.setUint16(off, 20, true); off += 2;           // version needed
      dv.setUint16(off, 0x0800, true); off += 2;
      dv.setUint16(off, 0, true); off += 2;
      dv.setUint16(off, dt.time, true); off += 2;
      dv.setUint16(off, dt.day, true); off += 2;
      dv.setUint32(off, e.crc, true); off += 4;
      dv.setUint32(off, e.data.length, true); off += 4;
      dv.setUint32(off, e.data.length, true); off += 4;
      dv.setUint16(off, e.name.length, true); off += 2;
      dv.setUint16(off, 0, true); off += 2;            // extra
      dv.setUint16(off, 0, true); off += 2;            // comment
      dv.setUint16(off, 0, true); off += 2;            // disk start
      dv.setUint16(off, 0, true); off += 2;            // internal attrs
      dv.setUint32(off, 0, true); off += 4;            // external attrs
      dv.setUint32(off, e.offset, true); off += 4;
      out.set(e.name, off); off += e.name.length;
    }
    var cdSize = off - cdStart;
    dv.setUint32(off, 0x06054b50, true); off += 4;     // EOCD
    dv.setUint16(off, 0, true); off += 2;              // this disk
    dv.setUint16(off, 0, true); off += 2;              // disk with CD
    dv.setUint16(off, entries.length, true); off += 2;
    dv.setUint16(off, entries.length, true); off += 2;
    dv.setUint32(off, cdSize, true); off += 4;
    dv.setUint32(off, cdStart, true); off += 4;
    dv.setUint16(off, 0, true); off += 2;              // comment len
    return out;
  }

  global.FoleyZip = { createZip: createZip, crc32: crc32 };
})(typeof window !== 'undefined' ? window : this);
