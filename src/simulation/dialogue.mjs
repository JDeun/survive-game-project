// The model classifies a short question. It never receives a save or generates world facts.
const lines = {
  greeting:'“목소리를 낮춰 주세요. 여기서도 들려요.”',
  supplies:'“얼마나 남았는지는 직접 세어 봐야 해요.”',
  safety:'“어제 지나간 길도 오늘은 다시 살펴요.”',
};
export function createDialogue({enabled=false,timeout=3500,origin='http://127.0.0.1:11434'}={}) {
  let available=false;
  const model='qwen3:0.6b';
  async function request(path,body){
    const response=await fetch(origin+path,{signal:AbortSignal.timeout(timeout),redirect:'error',
      ...(body && {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
    if(!response.ok) throw Error('연결 실패');
    let raw='';
    const decoder=new TextDecoder();
    for await (const chunk of response.body){
      raw+=decoder.decode(chunk,{stream:true});
      if(raw.length>65536)throw Error('응답 크기 초과');
    }
    return JSON.parse(raw+decoder.decode());
  }
  async function classify(question) {
    const result=await request('/api/generate',{model,stream:false,think:false,
      prompt:'Classify the following Korean question as greeting, supplies (food or water), or safety (danger or route).\n'+JSON.stringify(question),
      format:{type:'object',additionalProperties:false,properties:{intent:{type:'string',enum:Object.keys(lines)}},required:['intent']},
      options:{temperature:0,num_predict:32,seed:1}});
    const parsed=JSON.parse(result.response);
    if(!result.done || !parsed || typeof parsed.intent!=='string' || !Object.hasOwn(lines,parsed.intent) ||
       Object.keys(parsed).length!==1) throw Error('분류 오류');
    return parsed.intent;
  }
  return {
    get available(){return available;},
    async health(){
      available=false;
      if(enabled)try {
        if((await request('/api/tags')).models.some(m=>m.name===model)) {
          await classify('안녕하세요');
          available=true;
        }
      }catch{}
      return available;
    },
    async reply(question){
      if(typeof question!=='string'||!question.trim()||question.length>120)throw Error('질문은 1~120자로 입력하세요.');
      if(available)try {
        const intent=await classify(question);
        return {intent,text:lines[intent],fallback:false};
      }catch{available=false;}
      const intent=/물|식량|먹/.test(question)?'supplies':/안전|길|위험/.test(question)?'safety':'greeting';
      return {intent,text:lines[intent],fallback:true};
    },
  };
}
export const llmDialogue=createDialogue({enabled:globalThis.process?.env?.TIL_OLLAMA==='1'});
