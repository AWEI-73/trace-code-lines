#!/usr/bin/env node
// scan: read-only, zero-LLM facts about hard-coded literals (trace-scan/1). Facts only: no verdicts, no thresholds.
// Parsing reuses the optional tree-sitter loader (ast-graph.mjs loadAst); without it a lexical fallback runs and says so.
// The target code is only read as text, never imported or executed. See references/scan.md.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {gitRead} from './git-evidence.mjs';
import {noLinks} from './walker.mjs';
import {loadAst} from './ast-graph.mjs';

export const SCHEMA='trace-scan/1';
export const KINDS=['number','url','path','text','data-array','named-constant'];
const MARKER_RE=/(?:\/\/|#|\/\*|<!--|^\s*\*).*MVP-FIXED/;
const MAX_BYTES=2*1024*1024;
const CODE_EXT=/\.(?:mjs|cjs|js|jsx|ts|tsx|py)$/i;
const HTML_EXT=/\.html$/i;
const TEST_DIRS=new Set(['test','tests','__tests__','spec','fixtures','e2e']);
const GENERATED_DIRS=new Set(['dist','build','out','coverage']);
const VENDOR_DIRS=new Set(['node_modules','vendor','third_party']);
const UI_ATTRS=new Set(['placeholder','title','alt','aria-label']);
const UPPER_SNAKE=/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;
const CJK=/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/;
const PATH_RE=/^(?:[A-Za-z]:(?:\\\\?|\/)|~\/|\/[A-Za-z][\w.-]+(?:\/\S*)?$)/;
const LOG_RE=/(?:^|\.)(?:console|logger|logging)\.\w+$|(?:^|\.)log\.(?:debug|info|warn|warning|error|trace|fatal|critical)$|^print$/;
const ERR_RE=/(?:^|\.)\w*(?:Error|Exception)$/;

// ---------- classification helpers shared by every parser path ----------
const collapse=s=>String(s).replace(/\s+/g,' ').trim();
export function fileClass(rel){
 const segs=rel.toLowerCase().split('/'),base=segs.pop();
 if(!CODE_EXT.test(base)&&!HTML_EXT.test(base))return 'unsupported';
 if(segs.some(s=>VENDOR_DIRS.has(s)))return 'vendor';
 if(segs.some(s=>GENERATED_DIRS.has(s))||/\.min\.[cm]?js$/.test(base))return 'generated';
 if(segs.some(s=>TEST_DIRS.has(s))||/\.(?:test|spec)\./.test(base)||/^test_.*\.py$/.test(base))return 'test';
 return null;
}
// Kind of one string literal (value without quotes); null when it is none of url/path/text.
export function stringKind(v,allowText=true){
 if(!v||v.length<2)return null;
 if(/^(?:https?|wss?):\/\//.test(v))return 'url';
 if(PATH_RE.test(v))return 'path';
 if(!allowText)return null;
 if(CJK.test(v))return 'text';
 return v.trim().split(/\s+/).filter(w=>/\p{L}/u.test(w)).length>=3?'text':null;
}
const numberValue=text=>{const clean=text.replace(/_/g,'').replace(/[nNjJlL]$/,'');const num=Number(clean);return {clean,num};};
const isSkippableNumber=num=>num===0||num===1;
const callName=text=>text.replace(/\s+/g,'');
const hasVisible=s=>/[\p{L}\p{N}]/u.test(s);

// ---------- tree-sitter walk (JS/TS/TSX and Python) ----------
const TYPE_RE=/(?:^|_)type(?:_|s$|$)|^(?:interface_declaration|ambient_declaration|import_statement|import_from_statement|future_import_statement|import_require_clause|comment|regex|regex_pattern|extends_type_clause|implements_clause|method_signature|function_signature|abstract_method_signature|property_signature|index_signature|call_signature|construct_signature)$/;
const BOUNDARY=new Set(['function_declaration','function_expression','function','arrow_function','method_definition','generator_function','generator_function_declaration','function_definition','lambda','class_body','class_definition','statement_block','block','program','module']);
const NUM_NODES=new Set(['number','integer','float']);
const STR_NODES=new Set(['string','concatenated_string']);

function scanTree(root,py,emit){
 const strOf=n=>{
  if(n.type==='template_string'){let s='';for(const c of n.children){if(c.type==='string_fragment'||c.type==='escape_sequence')s+=c.text;else if(c.type==='template_substitution')s+='{}';}return s;}
  if(n.type==='concatenated_string')return n.namedChildren.filter(c=>c.type==='string').map(strOf).join('');
  if(py){const a=n.children.find(c=>c.type==='string_start'),b=n.children.findLast(c=>c.type==='string_end');return a&&b?n.text.slice(a.text.length,n.text.length-b.text.length):'';}
  return n.text.slice(1,-1);
 };
 const plain=n=>n.type==='template_string'?!n.namedChildren.some(c=>c.type==='template_substitution'):n.type==='concatenated_string'?n.namedChildren.every(plain):n.type==='string'?!(py&&n.namedChildren.some(c=>c.type==='interpolation')):true;
 const context=n=>{
  for(let p=n.parent;p;p=p.parent){
   const t=p.type;
   if(t==='call_expression'||t==='call'){const name=callName(p.childForFieldName('function')?.text??'');if(LOG_RE.test(name))return 'log';if(ERR_RE.test(name))return 'error';}
   else if(t==='new_expression'){if(ERR_RE.test(callName(p.childForFieldName('constructor')?.text??'')))return 'error';}
   else if(t==='throw_statement'||t==='raise_statement')return 'error';
   else if(t==='jsx_element'||t==='jsx_self_closing_element'||t==='jsx_fragment')return 'ui';
   if(BOUNDARY.has(t))break;
  }
  return 'other';
 };
 // A single literal: number, plain string, plain template, or a negated number. Returns the literal node or null.
 const unwrap=n=>{while(n&&['parenthesized_expression','as_expression','satisfies_expression','non_null_expression'].includes(n.type))n=n.namedChildren[0];return n;};
 const literalOf=n=>{
  n=unwrap(n);if(!n)return null;
  if(NUM_NODES.has(n.type))return n;
  if((n.type==='unary_expression'||n.type==='unary_operator')&&n.child(0)?.type==='-'&&NUM_NODES.has(n.namedChildren[0]?.type))return n;
  if((STR_NODES.has(n.type)||n.type==='template_string')&&plain(n)&&strOf(n).length>0)return n;
  return null;
 };
 const numberItem=(n,outer)=>{
  const neg=outer&&outer.type!==n.type&&outer.child(0)?.type==='-',{clean,num}=numberValue(n.text);
  if(isSkippableNumber(num))return;
  emit(n.startPosition.row+1,'number',context(outer??n),(neg?'-':'')+clean);
 };
 const stringItem=(n,allowText=true,forceText=false)=>{
  const v=strOf(n);if(!v)return;
  const kind=forceText?(v.length>=2&&hasVisible(v)?'text':null):stringKind(v,allowText);
  if(kind)emit(n.startPosition.row+1,kind,forceText?'ui':context(n),v);
 };
 const moduleLevel=n=>{let p=n.parent;if(p?.type==='export_statement')p=p.parent;return p?.type==='program'||p?.type==='module';};
 const namedConstant=(name,lit,line)=>{emit(line,'named-constant','other',name+' = '+collapse(lit.text));};
 const visit=n=>{
  const t=n.type;
  if(TYPE_RE.test(t))return;
  switch(t){
   case 'expression_statement':
    if(n.namedChildCount===1&&STR_NODES.has(n.namedChildren[0].type))return;// directive / docstring / bare string
    if(py&&moduleLevel(n)&&n.namedChildren[0]?.type==='assignment'){
     const a=n.namedChildren[0],l=a.childForFieldName('left'),r=a.childForFieldName('right'),lit=l?.type==='identifier'&&UPPER_SNAKE.test(l.text)&&l.text.length>1&&r?literalOf(r):null;
     if(lit){namedConstant(l.text,lit,l.startPosition.row+1);return;}
    }
    break;
   case 'variable_declarator':{
    const name=n.childForFieldName('name'),value=n.childForFieldName('value');
    if(name?.type==='identifier'&&UPPER_SNAKE.test(name.text)&&name.text.length>1&&value&&moduleLevel(n.parent)){
     const lit=literalOf(value);if(lit){namedConstant(name.text,lit,name.startPosition.row+1);return;}
    }
    break;}
   case 'pair':{const k=n.childForFieldName('key'),v=n.childForFieldName('value');if(k?.type==='computed_property_name')visit(k);if(v)visit(v);return;}
   case 'subscript_expression':case 'subscript':{
    for(const c of n.namedChildren)if(!STR_NODES.has(c.type)&&c.type!=='template_string')visit(c);return;}
   case 'call_expression':{
    const f=n.childForFieldName('function'),args=n.childForFieldName('arguments');
    if(f&&(f.type==='import'||f.text==='require')&&args){for(const c of args.namedChildren.slice(1))visit(c);return;}
    break;}
   case 'string':case 'concatenated_string':{
    const p=n.parent?.type;
    if(p==='import_statement'||p==='export_statement'||p==='import_from_statement')return;
    stringItem(n);return;}
   case 'template_string':{
    const p=n.parent;
    if(p?.type==='call_expression'&&p.childForFieldName('arguments')?.id===n.id)return;// tagged template (sql``, css``)
    stringItem(n);for(const c of n.namedChildren)if(c.type==='template_substitution')visit(c);return;}
   case 'jsx_text':{const v=collapse(n.text);if(v.length>=2&&hasVisible(v))emit(n.startPosition.row+1,'text','ui',v);return;}
   case 'jsx_attribute':{
    const name=n.namedChildren[0]?.text?.toLowerCase(),val=n.namedChildren[1];
    if(val&&val.type==='string')stringItem(val,false,UI_ATTRS.has(name));
    else if(val)visit(val);
    return;}
   case 'number':case 'integer':case 'float':numberItem(n,null);return;
   case 'unary_expression':case 'unary_operator':{
    const o=n.namedChildren[0];
    if(n.child(0)?.type==='-'&&o&&NUM_NODES.has(o.type)){numberItem(o,n);return;}
    break;}
   case 'array':case 'list':{
    const els=n.namedChildren.filter(c=>c.type!=='comment');
    const isAll=els.length>=3&&els.every(literalOf);
    const dunder=py&&n.parent?.type==='assignment'&&n.parent.childForFieldName('left')?.text==='__all__';
    if(isAll&&!dunder){emit(n.startPosition.row+1,'data-array',context(n),collapse(n.text));return;}
    break;}
   default:break;
  }
  for(const c of n.namedChildren)visit(c);
 };
 visit(root);
}

// ---------- lexical fallback (no tree-sitter): one tokenizer for JS-like and Python ----------
const NUM_RE=/(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)[nNjJlL]?/y;
const OPS_RE=/===?|!==?|=>|<=|>=|\?\?=?|\?\.|\*\*=?|\+\+|--|&&|\|\||[-+*/%&|^]=|:=|\.\.\./y;
const REGEX_BEFORE=new Set(['return','typeof','case','in','of','delete','void','throw','new','else','do','yield','await']);
function lex(src,py){
 const toks=[],n=src.length;let i=0,line=1;
 const push=(type,text,start,end,l,more)=>toks.push({type,text,start,end,line:l,endLine:line,...more});
 while(i<n){
  const c=src[i];
  if(c==='\n'){if(py)push('nl','\n',i,i+1,line);line++;i++;continue;}
  if(/[ \t\r\f\v\uFEFF]/.test(c)){i++;continue;}
  if(py?c==='#':c==='/'&&src[i+1]==='/'){while(i<n&&src[i]!=='\n')i++;continue;}
  if(!py&&c==='/'&&src[i+1]==='*'){const e=src.indexOf('*/',i+2),end=e<0?n:e+2;for(let k=i;k<end;k++)if(src[k]==='\n')line++;i=end;continue;}
  const prev=toks.at(-1);
  let quoteAt=-1,start=i;
  if(c==='"'||c==="'")quoteAt=i;
  else if(py&&/[rRbBuUfF]/.test(c)){const m=/^[rRbBuUfF]{1,2}(?=["'])/.exec(src.slice(i,i+3));if(m)quoteAt=i+m[0].length;}
  if(quoteAt>=0){
   const q=src[quoteAt],triple=src.startsWith(q+q+q,quoteAt),startLine=line,body=quoteAt+(triple?3:1);
   let j=body;
   while(j<n){
    if(src[j]==='\\'){if(src[j+1]==='\n')line++;j+=2;continue;}
    if(triple){if(src.startsWith(q+q+q,j))break;}else if(src[j]===q||src[j]==='\n')break;
    if(src[j]==='\n')line++;j++;
   }
   const value=src.slice(body,Math.min(j,n));
   const end=triple?Math.min(j+3,n):src[j]===q?j+1:j;
   toks.push({type:'str',text:src.slice(start,end),value,start,end,line:startLine,endLine:line});i=end;continue;
  }
  if(!py&&c==='`'){
   const startLine=line;let j=i+1,frag='',sub=false;
   while(j<n&&src[j]!=='`'){
    if(src[j]==='\\'){frag+=src.slice(j,j+2);j+=2;continue;}
    if(src[j]==='$'&&src[j+1]==='{'){sub=true;let d=1;j+=2;while(j<n&&d>0){if(src[j]==='{')d++;else if(src[j]==='}')d--;else if(src[j]==='\n')line++;j++;}frag+='{}';continue;}
    if(src[j]==='\n')line++;frag+=src[j];j++;
   }
   toks.push({type:'tmpl',text:src.slice(i,j+1),value:frag,sub,start:i,end:Math.min(j+1,n),line:startLine,endLine:line});i=Math.min(j+1,n);continue;
  }
  if(/\d/.test(c)||c==='.'&&/\d/.test(src[i+1]??'')){NUM_RE.lastIndex=i;const m=NUM_RE.exec(src);if(m){push('num',m[0],i,i+m[0].length,line);i+=m[0].length;continue;}}
  if(/[A-Za-z_$\u0080-\uffff]/.test(c)){let j=i+1;while(j<n&&/[\w$\u0080-\uffff]/.test(src[j]))j++;push('id',src.slice(i,j),i,j,line);i=j;continue;}
  if(!py&&c==='/'&&(!prev||prev.type==='punct'&&!/^[)\]}]$/.test(prev.text)||prev.type==='id'&&REGEX_BEFORE.has(prev.text))){
   let j=i+1,cls=false,ok=false;
   while(j<n&&src[j]!=='\n'){if(src[j]==='\\'){j+=2;continue;}if(src[j]==='[')cls=true;else if(src[j]===']')cls=false;else if(src[j]==='/'&&!cls){ok=true;break;}j++;}
   if(ok){j++;while(j<n&&/[a-z]/i.test(src[j]))j++;push('regex',src.slice(i,j),i,j,line);i=j;continue;}
  }
  OPS_RE.lastIndex=i;const op=OPS_RE.exec(src);
  if(op){push('punct',op[0],i,i+op[0].length,line);i+=op[0].length;continue;}
  push('punct',c,i,i+1,line);i++;
 }
 return toks;
}
function scanLex(src,py,emit){
 const toks=lex(src,py),br=[],consumed=new Set();
 let stmtStart=true,stmtKw=null;
 const isLit=t=>t&&(t.type==='str'||t.type==='num'||t.type==='tmpl'&&!t.sub);
 const ctx=()=>{
  for(let k=br.length-1;k>=0;k--){const e=br[k];if(e.ch==='{'&&!py)break;if(e.log)return 'log';if(e.err)return 'error';}
  return stmtKw==='throw'||stmtKw==='raise'?'error':'other';
 };
 const numItem=(i,t)=>{
  const {clean,num}=numberValue(t.text);if(isSkippableNumber(num))return;
  const p=toks[i-1],pp=toks[i-2];
  const neg=p&&p.type==='punct'&&p.text==='-'&&!(pp&&(pp.type==='num'||pp.type==='str'||pp.type==='id'&&!REGEX_BEFORE.has(pp.text)||pp.type==='punct'&&/^[)\]}]$/.test(pp.text)));
  emit(neg?p.line:t.line,'number',ctx(),(neg?'-':'')+clean);
 };
 for(let i=0;i<toks.length;i++){
  const t=toks[i],rp=toks[i-1],rn=toks[i+1];
  let p=rp,nx=rn;for(let k=i-1;k>=0&&toks[k].type==='nl';k--)p=toks[k-1];for(let k=i+1;k<toks.length&&toks[k].type==='nl';k++)nx=toks[k+1];
  if(t.type==='nl'){if(py&&br.length===0)stmtStart=true;continue;}
  if(stmtStart){stmtKw=t.type==='id'?t.text:null;stmtStart=false;}
  if(consumed.has(i))continue;
  if(t.type==='punct'){
   if(t.text==='['&&!(p&&(p.type==='id'&&!REGEX_BEFORE.has(p.text)||p.type==='punct'&&/^[)\]]$/.test(p.text)||p.type==='str'))){
    // data-array: three or more literal elements
    let j=i+1,count=0,ok=true;
    for(;j<toks.length;j++){
     const e=toks[j];if(e.type==='nl')continue;
     if(e.text===']'&&e.type==='punct')break;
     if(e.type==='punct'&&e.text==='-'&&toks[j+1]?.type==='num'){continue;}
     if(isLit(e)){count++;let k=j+1;while(toks[k]?.type==='nl')k++;if(toks[k]?.type==='punct'&&toks[k].text===','){j=k;continue;}if(toks[k]?.type==='punct'&&toks[k].text===']'){j=k-1;continue;}}
     ok=false;break;
    }
    const dunder=py&&toks[i-1]?.text==='='&&toks[i-2]?.text==='__all__';
    if(ok&&count>=3&&toks[j]?.text===']'&&!dunder){emit(t.line,'data-array',ctx(),collapse(src.slice(t.start,toks[j].end)));i=j;continue;}
   }
   if(/^[([{]$/.test(t.text)){
    let name='',last='';
    if(t.text==='('&&p?.type==='id'){const parts=[p.text];let j=i-1;while(toks[j-1]?.text==='.'&&toks[j-2]?.type==='id'){parts.unshift(toks[j-2].text);j-=2;}name=parts.join('.');last=parts.at(-1);}
    br.push({ch:t.text,log:LOG_RE.test(name),err:ERR_RE.test(last)});
    if(t.text==='{'&&!py)stmtStart=true;
   }else if(/^[)\]}]$/.test(t.text)){br.pop();if(t.text==='}'&&!py)stmtStart=true;}
   else if(t.text===';')stmtStart=true;
   continue;
  }
  if(t.type==='id'){
   // named-constant: module-level UPPER_SNAKE = literal
   if(br.length===0){
    let nameIdx=-1;
    if(!py&&(t.text==='const'||t.text==='let'||t.text==='var'))nameIdx=i+1;
    else if(py&&(t.start===0||src[t.start-1]==='\n')&&UPPER_SNAKE.test(t.text))nameIdx=i;
    const nameTok=toks[nameIdx];
    if(nameTok?.type==='id'&&UPPER_SNAKE.test(nameTok.text)&&nameTok.text.length>1){
     let j=nameIdx+1;
     if(toks[j]?.text===':'&&toks[j+1]?.type==='id'&&toks[j+2]?.text==='=')j+=2;
     if(toks[j]?.text==='='&&toks[j]?.type==='punct'){
      let k=j+1;const neg=toks[k]?.text==='-'&&toks[k+1]?.type==='num';if(neg)k++;
      const lit=toks[k],after=toks[k+1];
      if(isLit(lit)&&(!after||after.type==='nl'||after.text===';'||after.line>lit.endLine||after.text==='as')&&(lit.type!=='str'||lit.value.length>0)){
       emit(nameTok.line,'named-constant','other',nameTok.text+' = '+collapse((neg?'-':'')+lit.text));
       for(let m=j+1;m<=k;m++)consumed.add(m);continue;
      }
     }
    }
   }
   continue;
  }
  if(t.type==='num'){numItem(i,t);continue;}
  if(t.type==='tmpl'){
   if(p?.type==='id'&&p.end===t.start&&!REGEX_BEFORE.has(p.text))continue;// tagged template
   const k=stringKind(t.value);if(k)emit(t.line,k,ctx(),t.value);continue;
  }
  if(t.type==='str'){
   if(py?br.length===0&&(!rp||rp.type==='nl')&&(!rn||rn.type==='nl'):(!p||/^[;{}]$/.test(p.text))&&(!nx||nx.text===';'||nx.line>t.endLine))continue;// docstring / directive
   if(p&&(p.text==='from'||p.text==='import'||p.text==='export'||p.text==='('&&/^(?:require|import)$/.test(toks[i-2]?.text??'')))continue;
   if(nx&&nx.type==='punct'&&nx.text===':'&&p&&p.type==='punct'&&/^[{,]$/.test(p.text))continue;// object/dict key
   if(p&&p.type==='punct'&&p.text==='['&&nx?.text===']'&&toks[i-2]&&(toks[i-2].type==='id'||/^[)\]]$/.test(toks[i-2].text)))continue;// subscript key
   const k=stringKind(t.value);if(k)emit(t.line,k,ctx(),t.value);
  }
 }
}

// ---------- HTML: tag tokenizer (visible text nodes + a few attributes); <script> bodies go to the JS path ----------
function scanHtml(src,emit,scanScript){
 const starts=[0];for(let i=0;i<src.length;i++)if(src[i]==='\n')starts.push(i+1);
 const lineAt=off=>{let lo=0,hi=starts.length-1;while(lo<hi){const mid=(lo+hi+1)>>1;if(starts[mid]<=off)lo=mid;else hi=mid-1;}return lo+1;};
 const text=(from,to)=>{
  const raw=src.slice(from,to),m=/\S/.exec(raw);if(!m)return;
  const v=collapse(raw);if(v.length<2||!hasVisible(v))return;
  emit(lineAt(from+m.index),'text','ui',v);
 };
 let i=0;const n=src.length;
 while(i<n){
  const lt=src.indexOf('<',i);
  if(lt<0){text(i,n);break;}
  text(i,lt);
  if(src.startsWith('<!--',lt)){const e=src.indexOf('-->',lt+4);i=e<0?n:e+3;continue;}
  const tag=/^<(\/?)([A-Za-z][\w:-]*)/.exec(src.slice(lt,lt+64));
  if(!tag){if(/^<[!?]/.test(src.slice(lt,lt+2))){const e=src.indexOf('>',lt);i=e<0?n:e+1;continue;}text(lt,lt+1);i=lt+1;continue;}
  let j=lt+tag[0].length;const attrs=[];
  const ATTR=/\s*([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/y;
  for(;;){
   ATTR.lastIndex=j;
   while(j<n&&/[\s/]/.test(src[j])&&!(src[j]==='/'&&src[j+1]==='>'))j++;
   ATTR.lastIndex=j;const m=ATTR.exec(src);
   if(!m||m.index!==j)break;
   attrs.push({name:m[1].toLowerCase(),value:m[2]??m[3]??m[4]??'',at:j});j=ATTR.lastIndex;
  }
  const close=src.indexOf('>',j);j=close<0?n:close+1;
  const name=tag[2].toLowerCase();
  if(!tag[1]){
   for(const a of attrs)if(UI_ATTRS.has(a.name)){const v=collapse(a.value);if(v.length>=2&&hasVisible(v))emit(lineAt(a.at),'text','ui',v);}
   if(name==='script'||name==='style'){
    const e=src.slice(j).search(new RegExp('</'+name+'\\b','i')),end=e<0?n:j+e;
    const type=(attrs.find(a=>a.name==='type')?.value??'').toLowerCase();
    if(name==='script'&&(!type||/^(?:module|(?:text|application)\/(?:javascript|ecmascript))$/.test(type))&&!attrs.some(a=>a.name==='src'))scanScript(src.slice(j,end),lineAt(j)-1);
    i=end;continue;
   }
  }
  i=j;
 }
}

// ---------- orchestration ----------
function listFiles(root){
 try{
  if(gitRead(root,['rev-parse','--is-inside-work-tree'],{safeDirectory:root}).trim()==='true')
   return {git:true,files:gitRead(root,['ls-files','-z','--cached','--others','--exclude-standard'],{safeDirectory:root}).split('\0').filter(Boolean)};
 }catch{/* not a git repo: walk below */}
 const out=[],skip=new Set(['node_modules','.git','dist','build']);
 const walk=(dir,rel)=>{let es;try{es=fs.readdirSync(dir,{withFileTypes:true});}catch{return;}
  for(const e of es){if(e.isSymbolicLink())continue;const r=rel?rel+'/'+e.name:e.name;if(e.isDirectory()){if(!skip.has(e.name))walk(path.join(dir,e.name),r);}else if(e.isFile())out.push(r);}};
 walk(root,'');return {git:false,files:out};
}
function gitFacts(root){
 try{
  const commit=gitRead(root,['rev-parse','--verify','HEAD'],{safeDirectory:root}).trim();
  const dirty=gitRead(root,['status','--porcelain'],{safeDirectory:root}).trim().length>0;
  return {commit,dirty};
 }catch{return {commit:null,dirty:false};}
}
export function skillVersion(){
 try{return /^\s*version:\s*(\S+)/m.exec(fs.readFileSync(new URL('../SKILL.md',import.meta.url),'utf8'))?.[1]??null;}catch{return null;}
}

export async function scanLiterals(rootArg,{ast}={}){
 const root=path.resolve(rootArg);
 if(!fs.statSync(root).isDirectory())throw Error('--root must be a directory');
 ast??=await loadAst();
 const {git,files}=listFiles(root);
 const skipped={test:0,generated:0,vendor:0,unsupported:0},items=[];
 const stat={ts:0,rx:0,syntaxErrors:0,unreadable:0,symlinks:0,oversize:0,html:0,pyNoGrammar:false};
 const parsers={};
 const parserFor=lang=>parsers[lang]??=(()=>{const p=new ast.Parser();p.setLanguage(ast.langs[lang]);return p;})();
 const langOf=rel=>/\.py$/i.test(rel)?'python':/\.tsx$/i.test(rel)?'tsx':/\.ts$/i.test(rel)?'typescript':'javascript';
 let filesScanned=0;
 for(const rel of files.sort()){
  const cls=fileClass(rel);
  if(cls){skipped[cls]++;continue;}
  const full=path.join(root,rel);
  let body;
  try{
   const st=fs.lstatSync(full);
   if(st.isSymbolicLink()){stat.symlinks++;continue;}
   if(!st.isFile())continue;
   if(st.size>MAX_BYTES){skipped.generated++;stat.oversize++;continue;}
   body=fs.readFileSync(full,'utf8');
  }catch{stat.unreadable++;continue;}
  if(body.charCodeAt(0)===0xFEFF)body=body.slice(1);
  if(body.length>20000&&body.length/body.split('\n').length>400){skipped.generated++;continue;}
  const lines=body.split(/\r?\n/);
  filesScanned++;
  const mk=offset=>(line,kind,context,value)=>{
   line+=offset;
   const v=collapse(value),here=lines[line-1]??'',above=lines[line-2]??'';
   items.push({file:rel,line,kind,context,value:v.slice(0,80),tagged:MARKER_RE.test(here)||MARKER_RE.test(above),
    key:crypto.createHash('sha1').update(rel+'\u0000'+kind+'\u0000'+v).digest('hex').slice(0,16)});
  };
  const scanCode=(src,lang,offset)=>{
   const emit=mk(offset),py=lang==='python';
   const useTree=ast.ok&&ast.langs[lang]&&!(py&&!ast.langs.python);
   if(py&&ast.ok&&!ast.langs.python)stat.pyNoGrammar=true;
   if(useTree){
    let tree;
    try{tree=parserFor(lang).parse(src);}catch{tree=null;}
    if(tree){
     try{if(tree.rootNode.hasError)stat.syntaxErrors++;scanTree(tree.rootNode,py,emit);stat.ts++;}
     finally{tree.delete?.();}
     return;
    }
   }
   stat.rx++;scanLex(src,py,emit);
  };
  if(HTML_EXT.test(rel)){stat.html++;scanHtml(body,mk(0),(src,offset)=>scanCode(src,'javascript',offset));}
  else scanCode(body,langOf(rel),0);
 }
 items.sort((a,b)=>a.file<b.file?-1:a.file>b.file?1:a.line-b.line||(a.kind<b.kind?-1:a.kind>b.kind?1:0));
 const byKind=Object.fromEntries(KINDS.map(k=>[k,0]));for(const it of items)byKind[it.kind]++;
 const parser=stat.ts&&stat.rx?'mixed':stat.ts?'tree-sitter':stat.rx?'regex':ast.ok?'tree-sitter':'regex';
 const limits=[
  'Static reading only: reports literals that are numbers (other than 0, 1, -1), URLs, absolute paths, human-facing text, literal-only arrays of 3 or more elements, and module-level UPPER_SNAKE constants. Short or single-word strings that are not URLs or paths are not reported.',
  'A named-constant is reported instead of its inner literal; its value reads "NAME = literal", and any number or non-empty string counts, including 0 and 1. The elements of a reported data-array are not reported again.',
  'Only .js .mjs .cjs .jsx .ts .tsx .py .html are scanned; every other tracked file is counted under skipped.unsupported.',
  'HTML is read with a built-in tag tokenizer (no HTML grammar): visible text nodes, placeholder/title/alt/aria-label values, and inline script bodies; <style> and external scripts are not read. Text nodes without a letter or digit, and single characters, are not reported.',
  git?'Tracked and untracked-but-not-ignored files are scanned (git ls-files --cached --others --exclude-standard); ignored files are not read.':'Not a git repository: files were found by a directory walk that skips node_modules, .git, dist and build; target.commit is null.',
 ];
 if(!ast.ok)limits.push('tree-sitter is not installed, so a lexical fallback was used: type positions, JSX text and nested object context are less reliable, and counts may be higher or lower than a syntax-tree scan. ('+ast.reason+')');
 else if(stat.rx)limits.push(stat.rx+' file(s) were read with the lexical fallback instead of tree-sitter'+(stat.pyNoGrammar?' (the Python grammar is not installed)':' (parse failure)')+'.');
 if(stat.syntaxErrors)limits.push(stat.syntaxErrors+' file(s) contain syntax the grammar could not fully parse; literals in those regions may be missing.');
 if(stat.oversize)limits.push(stat.oversize+' file(s) over 2 MB were not read and are counted under skipped.generated; minified-looking files are counted there too.');
 if(stat.symlinks)limits.push(stat.symlinks+' symbolic link(s) were not followed.');
 if(stat.unreadable)limits.push(stat.unreadable+' file(s) could not be read.');
 limits.push('Tagged templates (sql``, css``), object/dict keys, string subscripts, comments, docstrings, import specifiers and TypeScript type positions are never reported. A line is tagged when it or the line above carries MVP-FIXED inside a comment.');
 const gf=git?gitFacts(root):{commit:null,dirty:false};
 return {
  schema:SCHEMA,
  tool:{name:'trace-code-lines',version:skillVersion()},
  target:{root,commit:gf.commit,dirty:gf.dirty},
  generatedAt:new Date().toISOString(),
  sections:{literals:{
   summary:{filesScanned,items:items.length,byKind,tagged:items.filter(i=>i.tagged).length,skipped,parser},
   items,limits,
  }},
 };
}

const HELP='Usage: node scripts/trace.mjs scan --root <repo> --out <file.json>\n'+
 '       node scripts/scan-literals.mjs --root <repo> --out <file.json>\n'+
 'Read-only scan of hard-coded literals (trace-scan/1 JSON, facts only). --out must be outside --root; without --out the JSON goes to stdout.\n'+
 'Optional tree-sitter: set TCL_AST_DIR to a folder with node_modules; otherwise a lexical fallback is used and noted in limits.';
export async function scanCli(args){
 const opts={};
 for(let i=0;i<args.length;i++){
  const a=args[i];
  if(a==='--help'){console.log(HELP);return 0;}
  if(a==='--root'||a==='--out'){if(args[i+1]===undefined||args[i+1].startsWith('--')){console.error('Usage: '+a+' needs a value (see scan --help)');return 1;}opts[a.slice(2)]=args[++i];}
  else{console.error('Usage: unknown option '+a+' (see scan --help)');return 1;}
 }
 if(!opts.root){console.error('Usage: scan needs --root <repo> (see scan --help)');return 1;}
 try{
  const root=path.resolve(opts.root);
  let out=null;
  if(opts.out){
   out=noLinks(opts.out);
   const rel=path.relative(root,out);
   if(!rel||rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel))throw Error('Output must be outside the scanned root.');
  }
  const report=await scanLiterals(root);
  const json=JSON.stringify(report,null,1)+'\n';
  if(out){fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,json,'utf8');const s=report.sections.literals.summary;console.log('scan: '+s.filesScanned+' files, '+s.items+' items ('+s.parser+') -> '+out);}
  else process.stdout.write(json);
  return 0;
 }catch(e){console.error(e.message);return 1;}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))process.exitCode=await scanCli(process.argv.slice(2));
