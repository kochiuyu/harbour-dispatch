from zipfile import ZipFile,ZIP_DEFLATED
from io import BytesIO
import struct,zlib
def change_one(oldZip,member,html,*,expected_count=38):
 old=ZipFile(BytesIO(oldZip))
 def eocd(b):
  for i in range(len(b)-22,max(-1,len(b)-65558),-1):
   if b[i:i+4]==b'PK\x05\x06' and i+22+int.from_bytes(b[i+20:i+22],'little')==len(b):return i
  raise RuntimeError('No exact ZIP footer')
 def local(z,b):
  info=sorted(z.infolist(),key=lambda i:i.header_offset)
  return {v.filename:b[v.header_offset:(info[i+1].header_offset if i+1<len(info) else z.start_dir)] for i,v in enumerate(info)}
 assert len(old.namelist())==expected_count and old.testzip() is None
 info=old.getinfo(member);before=local(old,oldZip)
 assert info.flag_bits&9==0 and info.compress_type==ZIP_DEFLATED
 b=bytearray(oldZip[:min(i.header_offset for i in old.infolist())]);offs={}
 ob=zlib.compressobj(9,zlib.DEFLATED,-15); raw=ob.compress(html)+ob.flush(); crc=zlib.crc32(html)
 for i in sorted(old.infolist(),key=lambda s:s.header_offset):
  loc=before[i.filename];offs[i.header_offset]=len(b)
  if i.filename!=member:b.extend(loc);continue
  a,d=struct.unpack_from('<HH',loc,26);start=30+a+d;hdr=bytearray(loc[:start])
  struct.pack_into('<III',hdr,14,crc,len(raw),len(html));b.extend(hdr);b.extend(raw);b.extend(loc[start+i.compress_size:])
 cd=len(b);end=eocd(oldZip);ofs=old.start_dir; n,u,l,p0=struct.unpack_from('<HHII',oldZip,end+8)
 assert p0==ofs and l==end-ofs and n==u==expected_count
 for _ in range(n):
  assert oldZip[ofs:ofs+4]==b'PK\x01\x02'
  a,d,e=struct.unpack_from('<HHH',oldZip,ofs+28)
  x=bytearray(oldZip[ofs:ofs+46+a+d+e]);ofs+=len(x)
  oldOff=struct.unpack_from('<I',x,42)[0];struct.pack_into('<I',x,42,offs[oldOff])
  if oldOff==info.header_offset:struct.pack_into('<III',x,16,crc,len(raw),len(html))
  b.extend(x)
 assert ofs==end
 x=bytearray(oldZip[end:]);struct.pack_into('<II',x,12,len(b)-cd,cd);b.extend(x)
 newZip=bytes(b)
 with ZipFile(BytesIO(newZip)) as new:
  assert new.testzip() is None and new.namelist()==old.namelist() and new.read(member)==html and new.comment==old.comment
  after=local(new,newZip)
  assert [n for n in before if before[n]!=after[n]]==[member]
 return newZip
