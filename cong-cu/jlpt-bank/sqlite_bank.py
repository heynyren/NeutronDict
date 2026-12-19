"""Compile the app's public JSON shards into a portable SQLite database (Python 3.11+)."""
import gzip
import json
from pathlib import Path
import sqlite3
import sys

ROOT = Path(__file__).resolve().parents[2]
BANK = ROOT / "extension/jlpt/bank"


def read(name):
    return json.loads((BANK / (name + ".json")).read_text(encoding="utf-8"))


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def insert(table, *values):
    db.execute(f"INSERT INTO {table} VALUES ({','.join('?' for _ in values)})", values)


db = sqlite3.connect(":memory:")
db.executescript("""
PRAGMA foreign_keys=ON;
PRAGMA user_version=1;
CREATE TABLE metadata(key TEXT PRIMARY KEY, value_json TEXT NOT NULL);
CREATE TABLE units(id TEXT PRIMARY KEY, kind TEXT, level TEXT, title TEXT, detail_json TEXT NOT NULL);
CREATE TABLE clips(id TEXT PRIMARY KEY, track TEXT, start REAL, end REAL, seconds REAL, archive TEXT,
                   byte_offset INTEGER, byte_count INTEGER, sha256 TEXT);
CREATE TABLE pictures(id TEXT PRIMARY KEY, webp BLOB NOT NULL);
CREATE TABLE groups_jlpt(id TEXT PRIMARY KEY, unit_id TEXT REFERENCES units, skill TEXT, number INTEGER,
                         instruction TEXT, clip_id TEXT REFERENCES clips, detail_json TEXT);
CREATE TABLE passages(id TEXT PRIMARY KEY, unit_id TEXT REFERENCES units, ja TEXT, vi TEXT, notes_json TEXT);
CREATE TABLE questions(id TEXT PRIMARY KEY, unit_id TEXT REFERENCES units, skill TEXT, number TEXT,
                       group_id TEXT REFERENCES groups_jlpt, passage_id TEXT REFERENCES passages,
                       prompt TEXT, answer INTEGER CHECK(answer BETWEEN 1 AND 4), explanation TEXT,
                       clip_id TEXT REFERENCES clips, detail_json TEXT);
CREATE TABLE choices(question_id TEXT REFERENCES questions, position INTEGER, label TEXT NOT NULL,
                     note_json TEXT, PRIMARY KEY(question_id,position));
CREATE TABLE lines(clip_id TEXT REFERENCES clips, position INTEGER, speaker TEXT, ja TEXT, vi TEXT,
                   start REAL, end REAL, PRIMARY KEY(clip_id,position));
CREATE TABLE words(id TEXT PRIMARY KEY, unit_id TEXT REFERENCES units, written TEXT, reading TEXT,
                   meaning TEXT, han_viet TEXT, detail_json TEXT);
CREATE TABLE word_sources(word_id TEXT REFERENCES words, book TEXT, ordinal TEXT);
CREATE TABLE word_quiz(word_id TEXT REFERENCES words, kind TEXT, answer_json TEXT,
                       distractors_json TEXT, PRIMARY KEY(word_id,kind));
CREATE TABLE patterns(unit_id TEXT REFERENCES units, position INTEGER, ja TEXT, vi TEXT, detail_json TEXT);
CREATE TABLE pages(unit_id TEXT REFERENCES units, number INTEGER, text TEXT, PRIMARY KEY(unit_id,number));
CREATE INDEX by_unit ON questions(unit_id,skill);
CREATE INDEX find_words ON words(written,reading);
CREATE INDEX by_kind ON units(kind,level);
CREATE INDEX by_source ON word_sources(book,ordinal);
CREATE VIEW answer_key AS SELECT q.id,q.unit_id,q.skill,q.prompt,q.answer,c.label FROM questions q
 JOIN choices c ON c.question_id=q.id AND c.position=q.answer;
""")
meta = read('index')
items = meta.pop('items')
for key, value in {**meta, "books":read("books")}.items():
    insert('metadata', key, encode(value))
clips = read("clips")
for cid, c in clips.items():
    insert('clips', cid, c['track'], c['start'], c.get('end',c['seconds']), c['seconds'],
           c['archive'], c['offset'], c['size'], c['sha256'])
for p in sorted(BANK.glob('*.webp')):
    insert('pictures', p.name, p.read_bytes())


def add_lines(cid, rows):
    # Some questions share a recording. Retain variant transcriptions in question details.
    if not rows or db.execute("SELECT 1 FROM lines WHERE clip_id=?",(cid,)).fetchone():
        return
    for index, line in enumerate(rows, 1):
        insert('lines', cid, index, line.get('speaker',line.get('nguoi')), line.get('ja'),
               line.get('vi'), line.get('start'), line.get('end'))


for summary in items:
    uid = summary['id']
    unit = read(uid)
    assert unit['id'] == uid
    groups = unit.pop("groups", {})
    pages = unit.pop('pages', [])
    passages = unit.pop('passages', {})
    questions = unit.pop('questions', [])
    entries = unit.pop('entries', [])
    insert('units', uid, unit['kind'], unit['level'], unit['title'], encode(unit))
    for key, gr in groups.items():
        cid = gr.get('clip')
        insert('groups_jlpt', uid+'/'+key, uid, gr['skill'], gr['number'], gr.get('instruction'), cid, encode(gr))
        add_lines(cid, gr.get("transcript"))
    for key, entry in passages.items():
        insert('passages', uid+'/'+key, uid, entry.get('ja'), entry.get('vi'), encode(entry.get("notes",[])))
    for q in questions:
        qid = q['id']
        group = q.get("group")
        passage = q.get("passage")
        clip = q.get('clip') or groups.get(group,{}).get("clip")
        options = q.pop("options")
        notes = q.pop('optionNotes', [])
        assert 1 <= q["answer"] <= len(options) and all(options), qid
        insert('questions', qid, uid, q['skill'], q['number'], uid+'/'+group if group else None,
               uid+'/'+passage if passage else None, q.get('prompt'), q['answer'], q.get('explanation'), clip, encode(q))
        for pos, value in enumerate(options, 1):
            insert('choices',qid,pos,value,encode(notes[pos-1] if notes else {}))
        add_lines(clip,q.get('transcript'))
    for w in entries:
        insert('words',w['id'],uid,w['w'],w.get('r'),w['m'],w.get('hv'),encode(w))
        for book, n in w['src']:
            insert('word_sources',w['id'],book,n)
    for i, pattern in enumerate(unit.get('patterns',[]),1):
        insert('patterns',uid,i,pattern.get('mau'),pattern.get('nghia'),encode(pattern))
    for row in unit.get("dialogue",[]):
        add_lines(row['clip'],[row])
    for page in pages:
        insert('pages',uid,page['page'],page['text'])
for kind, rows in read('vocab-quiz').items():
    for i, answer, distractors in rows:
        insert('word_quiz','word-'+str(i),kind,encode(answer),encode(distractors))
db.commit()
assert db.execute('PRAGMA integrity_check').fetchone()==('ok',)
assert not db.execute("PRAGMA foreign_key_check").fetchall()
for table in ['units','questions','answer_key','lines','words','word_quiz','patterns','clips','pictures']:
    print(table,db.execute(f"SELECT count(*) FROM {table}").fetchone()[0])
if len(sys.argv)>1:
    Path(sys.argv[1]).write_bytes(gzip.compress(db.serialize(),compresslevel=6,mtime=0))
