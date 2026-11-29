const MAX_INPUT_LENGTH=180;
const MAX_TOKENS=96;
const MAX_RESULT=1e100;

function tokenize(expression){
  const tokens=[];
  let index=0;
  while(index<expression.length){
    if(/\s/.test(expression[index])){index++;continue;}
    const rest=expression.slice(index);
    const number=rest.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);
    if(number){tokens.push({type:'number',value:Number(number[0])});index+=number[0].length;}
    else if('+-*/^()%'.includes(expression[index])){tokens.push({type:expression[index],value:expression[index]});index++;}
    else throw new Error('Unsupported character in calculation');
    if(tokens.length>MAX_TOKENS)throw new Error('Calculation is too complex');
  }
  return tokens;
}

export function evaluateMathRequest(request){
  if(typeof request!=='string'||request.length>2000)return null;
  const match=request.trim().match(/^(?:please\s+)?(?:calculate|compute|what\s+is|what's|whats|how\s+much\s+is)\s+(.+?)\s*[?。.!]?$/i);
  if(!match)return null;
  const expression=match[1]
    .replace(/(\\d+(?:\\.\\d+)?)\\s*%\\s+of\\s+(\\d+(?:\\.\\d+)?)/gi,'($1/100)*$2')
    .replace(/[,$€£]/g,'')
    .replace(/\b(multiplied\s+by|times)\b/gi,'*')
    .replace(/\b(divided\s+by|over)\b/gi,'/')
    .replace(/\bplus\b/gi,'+')
    .replace(/\bminus\b/gi,'-')
    .replace(/\bto\s+the\s+power\s+of\b/gi,'^')
    .trim();
  if(!expression||expression.length>MAX_INPUT_LENGTH)return null;
  let tokens;
  try{tokens=tokenize(expression);}catch{return null;}
  if(!tokens.length||!tokens.some(token=>['+','-','*','/','^','%'].includes(token.type)))return null;
  let position=0;
  const peek=()=>tokens[position]?.type;
  const take=type=>{if(peek()!==type)throw new Error('Invalid expression');return tokens[position++];};
  const checked=value=>{
    if(!Number.isFinite(value)||Math.abs(value)>MAX_RESULT)throw new Error('Calculation result is out of range');
    return value;
  };
  const additive=()=>{
    const primary=()=>{
      if(peek()==='number')return take('number').value;
      if(peek()==='('){take('(');const value=additive();take(')');return value;}
      throw new Error('Expected a number');
    };
    const power=()=>{
      let value=primary();
      if(peek()==='^'){take('^');value=checked(value**unary());}
      while(peek()==='%'){take('%');value=checked(value/100);}
      return value;
    };
    const unary=()=>{
      if(peek()==='+'){take('+');return unary();}
      if(peek()==='-'){take('-');return checked(-unary());}
      return power();
    };
    const multiplicative=()=>{
      let value=unary();
      while(peek()==='*'||peek()==='/'){
        const op=tokens[position++].type;const right=unary();
        if(op==='/'&&right===0)throw new Error('Division by zero');
        value=checked(op==='*'?value*right:value/right);
      }
      return value;
    };
    let value=multiplicative();
    while(peek()==='+'||peek()==='-'){
      const op=tokens[position++].type;const right=multiplicative();
      value=checked(op==='+'?value+right:value-right);
    }
    return value;
  };
  try{
    const value=checked(additive());
    if(position!==tokens.length)return null;
    return {expression,result:value,formatted:Number(value.toPrecision(12)).toString()};
  }catch{return null;}
}
