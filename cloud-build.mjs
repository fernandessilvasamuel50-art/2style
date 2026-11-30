import fs from 'node:fs';
import {parse} from '@babel/parser';
import traverseModule from '@babel/traverse';
import generateModule from '@babel/generator';
import * as t from '@babel/types';
const traverse=traverseModule.default??traverseModule;
const generate=generateModule.default??generateModule;
const names=new Set('all one run transaction createCompany audit entry move owned settings envelopes cash paidSale costOf snapshot consume packSale receipt execute act gallery card catalogData catalogHTML'.split(' '));
for(const name of ['domain','catalog','server']){
 let source=fs.readFileSync('src/'+name+'.js','utf8');
 if(name==='server'){
  source=source.split('if(process.argv[1]')[0]
   .replace(/ if\(localMode&&!one[^\n]+\n/,'')
   .replace(/import http[^\n]+\n/,'')
   .replace('openDB,one','one')
   .replace('export function createApp','export function createHandler')
   .replace('return http.createServer(async(req,res)=>{','return async(req,res)=>{')
   .replace(/\n \}\);\s*\}\s*$/,'\n };\n}\n')
   .replace(/   if\(localMode&&!\/[^\n]+\n/,'')
   .replace('4*1024*1024','3*1024*1024').replaceAll('4 MB','3 MB')
   .replace("let raw='';","let raw=typeof req.body==='string'?req.body:req.body==null?'':JSON.stringify(req.body);")
   .replace('for await(const chunk of req)','if(req.body==null)for await(const chunk of req)')
   .replace("try{b=JSON.parse(raw||'{}');}","if(Buffer.byteLength(raw)>limit)return send(413,{error:'Arquivo muito grande.'});try{b=JSON.parse(raw||'{}');}")
   .replace("return send(200,app.snapshot())","return send(200,transaction(db,()=>app.snapshot(),true))")
   .replace('./domain.js','./cloud-domain.js').replace('./catalog.js','./cloud-catalog.js');
 }
 const ast=parse(source,{sourceType:'module'});
 traverse(ast,{CallExpression:{exit(p){
  const n=p.node,c=n.callee;
  if((t.isIdentifier(c)&&names.has(c.name))||(t.isMemberExpression(c)&&t.isIdentifier(c.object,{name:'app'})&&['snapshot','act'].includes(c.property.name))){
   p.getFunctionParent().node.async=true;
   p.replaceWith(t.awaitExpression(n));p.skip();
  }else if(t.isMemberExpression(c)&&n.arguments.some(a=>t.isFunction(a)&&a.async)){
   const method=c.property.name;
   if(!['map','forEach'].includes(method))throw Error(method);
   p.getFunctionParent().node.async=true;
   p.replaceWith(t.awaitExpression(t.callExpression(t.identifier('orderedMap'),[c.object,n.arguments[0]])));p.skip();
  }
 }}});
 let output=generate(ast).code.replace("'./db.js'","'./cloud-db.js'");
 fs.writeFileSync('src/cloud-'+name+'.js',"import {orderedMap} from './cloud-db.js';\n"+output+'\n');
}


