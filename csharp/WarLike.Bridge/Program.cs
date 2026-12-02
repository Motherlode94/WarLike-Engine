using System.Net;
using System.Text;
using System.Text.Json;
using WarLike.Runtime;

// Public HTTP/auth lives in the supervisor; user assemblies get private stdio
// inside a Linux namespace sandbox. There is no unsandboxed HTTP execution mode.
if (!args.Contains("--isolated-worker")) {
    string python = OperatingSystem.IsWindows() ? "python" : "python3";
    var launch = new System.Diagnostics.ProcessStartInfo(python) { UseShellExecute=false };
    launch.ArgumentList.Add(Path.Combine(AppContext.BaseDirectory,"native_bridge.py"));
    launch.ArgumentList.Add("--assembly");launch.ArgumentList.Add(typeof(NativeScriptCompiler).Assembly.Location);

    using var supervisor=System.Diagnostics.Process.Start(launch) ?? throw new InvalidOperationException("Python 3 requis pour le superviseur C#.");
    Console.CancelKeyPress += (_, e) => { e.Cancel=true; if(!supervisor.HasExited)supervisor.Kill(entireProcessTree:true); };
    await supervisor.WaitForExitAsync();return;
}
using var protocolOutput=new StreamWriter(Console.OpenStandardOutput(),new UTF8Encoding(false)){AutoFlush=true};
// Console output from a user assembly must not corrupt the protocol stream.
Console.SetOut(TextWriter.Null);
var world = new GameWorld();
using var scriptCompiler = new NativeScriptCompiler();
long revision = 0;
long lastPlayFrame = 0;
var jsonOptions = new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
var gate = new SemaphoreSlim(1,1);
const int MaxSceneBytes = 2*1024*1024;
var permittedOrigins = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "http://localhost:8000", "http://127.0.0.1:8000", "http://localhost:8765", "http://127.0.0.1:8765", "https://warlike-engine.pages.dev" };
while (await Console.In.ReadLineAsync() is { } line) {
    using var input=JsonDocument.Parse(line);
    var context=new BridgeContext(input.RootElement.GetProperty("path").GetString()!,input.RootElement.GetProperty("body").GetString()!);
    await Handle(context);
    string data=Encoding.UTF8.GetString(context.Response.OutputStream.ToArray());
    await protocolOutput.WriteLineAsync(JsonSerializer.Serialize(new {status=context.Response.StatusCode,data=JsonSerializer.Deserialize<JsonElement>(data)},jsonOptions));
}
async Task Handle(BridgeContext ctx) {
    var req=ctx.Request;var res=ctx.Response;
    var origin=req.Headers["Origin"];
    if (origin is not null && !permittedOrigins.Contains(origin)) { res.StatusCode=403; res.Close(); return; }
    if (origin is not null) { res.Headers["Access-Control-Allow-Origin"]=origin; res.Headers["Vary"]="Origin"; }
    res.Headers["Access-Control-Allow-Methods"]="POST, GET, OPTIONS";
    res.Headers["Access-Control-Allow-Headers"]="Content-Type";
    if (req.Headers["Access-Control-Request-Private-Network"] == "true") res.Headers["Access-Control-Allow-Private-Network"]="true";
    res.Headers["Cache-Control"]="no-store";
    try {
        if (req.HttpMethod=="OPTIONS"){res.StatusCode=204;return;}
        if (req.Url?.AbsolutePath=="/health"&&req.HttpMethod=="GET"){await Reply(new {ready=true,engine="WarLike C# .NET 8",protocol=3,capabilities=new[]{"component-inspector","component-lifecycle","shared-play-frame","native-script-compiler","mono-behaviour","animator-commands"}});return;}
        if(req.Url?.AbsolutePath=="/stop" && req.HttpMethod=="POST") {
            using var doc=await ReadJson();long expected=doc.RootElement.GetProperty("revision").GetInt64();
            await gate.WaitAsync();try{if(expected!=revision){res.StatusCode=409;await Reply(new {error="Stale stop revision."});return;}world.Dispose();var logs=world.DrainMessages();world=new GameWorld();revision++;lastPlayFrame=0;await Reply(new {ok=true,revision,logs});}finally{gate.Release();}return;
        }
        if (req.Url?.AbsolutePath=="/scripts/compile" && req.HttpMethod=="POST") {
            using var doc=JsonDocument.Parse(await ReadBody(MaxSceneBytes));
            var scripts=doc.RootElement.GetProperty("scripts").EnumerateArray().Select(s=>new NativeScriptSource(
                s.GetProperty("name").GetString() ?? "", s.GetProperty("source").GetString() ?? "")).ToArray();
            await gate.WaitAsync(); try {
                var result=scriptCompiler.Compile(scripts);
                if (!result.Ok) res.StatusCode=400;
                await Reply(new {ok=result.Ok,classes=result.Classes,diagnostics=result.Diagnostics,error=result.Ok?null:string.Join("\n",result.Diagnostics.Where(d=>d.Severity=="error").Take(5).Select(d=>$"{d.File}:{d.Line}:{d.Column} · {d.Message}"))});
            } finally { gate.Release(); } return;
        }
        if (req.Url?.AbsolutePath=="/scene"&&req.HttpMethod=="POST"){
            if(req.ContentLength64>MaxSceneBytes){res.StatusCode=413;await Reply(new {error="Scene too large"});return;}
            var json=await ReadBody(MaxSceneBytes);
            var incoming=GameWorld.FromWarLikeJson(json,scriptCompiler.Types);
            await gate.WaitAsync();try{world.Dispose();world=incoming;revision++;lastPlayFrame=0;await Reply(new {ok=true,count=world.Actors.Count,revision});}finally{gate.Release();}return;
        }
        if (req.Url?.AbsolutePath=="/frame"&&req.HttpMethod=="POST"){
            using var doc=JsonDocument.Parse(await ReadBody(MaxSceneBytes));var input=doc.RootElement;
            long expected=input.GetProperty("revision").GetInt64(),frame=input.GetProperty("frame").GetInt64();
            float dt=input.GetProperty("dt").GetSingle();
            if(!float.IsFinite(dt)||dt<0||dt>.1f)throw new ArgumentOutOfRangeException(nameof(dt));
            await gate.WaitAsync();try{
                if(expected!=revision||frame<=lastPlayFrame){res.StatusCode=409;await Reply(new {error="Stale Play frame or scene revision."});return;}
                var keys=input.TryGetProperty("keys",out var keysValue)?keysValue.EnumerateArray().Select(k=>k.GetString()??"").ToArray():Array.Empty<string>();
                var pressed=input.TryGetProperty("pressedKeys",out var pressedValue)?pressedValue.EnumerateArray().Select(k=>k.GetString()??"").ToArray():Array.Empty<string>();
                world.SetInput(keys,pressed);world.ApplySharedFrame(input.GetProperty("actors"));world.Tick(dt);lastPlayFrame=frame;
                await Reply(new {ok=true,revision,frame,logs=world.DrainMessages(),actors=world.Actors.Select(a=>new {id=a.Id,x=a.Position.X*64,y=a.Position.Z*64,elevation3d=a.Position.Y,rotation=a.Rotation,hp=a.Health,enabled=a.Enabled,animatorCommands=a.GetComponent<Animator>()?.DrainCommands()}).ToArray()});
            }finally{gate.Release();}return;
        }
        if (req.HttpMethod=="POST" && req.Url?.AbsolutePath is "/components/inspect" or "/components/set") {
            using var doc=await ReadJson(); var input=doc.RootElement;
            int actorId=RequiredInt(input,"id");
            await gate.WaitAsync();try {
                if (!input.TryGetProperty("revision",out var expected) || !expected.TryGetInt64(out long expectedRevision) || expectedRevision!=revision) {
                    res.StatusCode=409;await Reply(new {error="Scene changed in .NET. Send the scene again."});return;
                }
                if(req.Url.AbsolutePath=="/components/inspect") {
                    await Reply(new {ok=true,revision,actor=RuntimeInspector.Inspect(world,actorId)});return;
                }
                {
                    int index=RequiredInt(input,"index");
                    string property=input.GetProperty("property").GetString() ?? throw new ArgumentException("Property is required.");
                    var actor=RuntimeInspector.Set(world,actorId,index,property,input.GetProperty("value"));
                    await Reply(new {ok=true,revision,actor});return;
                }
            }finally{gate.Release();}return;
        }
        if (req.Url?.AbsolutePath=="/tick"&&req.HttpMethod=="POST"){
            using var doc=await ReadJson();
            var root=doc.RootElement;
            var dt=root.TryGetProperty("dt",out var time)?time.GetSingle():1f/60f;
            if(!float.IsFinite(dt)||dt<0||dt>0.25f)throw new ArgumentOutOfRangeException(nameof(dt),"Expected 0 <= dt <= 0.25");
            await gate.WaitAsync();try{
                world.Tick(dt);
                await Reply(new {ok=true,actors=world.Actors.Select(a=>new {id=a.Id,x=a.Position.X*64,y=a.Position.Z*64,elevation3d=a.Position.Y,rotation=a.Rotation,hp=a.Health}).ToArray()});
            }finally{gate.Release();}return;
        }
        res.StatusCode=404;await Reply(new {error="Not found"});
    }catch(InvalidDataException e){res.StatusCode=413;await Reply(new {error=e.Message});}
    catch(KeyNotFoundException e){res.StatusCode=404;await Reply(new {error=e.Message});}
    catch(Exception e){res.StatusCode=400;var root=e.GetBaseException();string reason=root.GetType().Name+": "+root.Message;
        if(req.Url?.AbsolutePath=="/scripts/compile" && (root is FileNotFoundException || root is OutOfMemoryException)) {
            try {
                reason+=" · "+string.Join("; ",File.ReadLines("/proc/self/status").Where(line=>line.StartsWith("VmSize:")||line.StartsWith("VmRSS:")||line.StartsWith("Threads:")));
                reason+="; descriptors="+Directory.GetFiles("/proc/self/fd").Length+"; GC="+GC.GetTotalMemory(false);
                if(root is FileNotFoundException missing && missing.FileName is not null) {
                    string file=Path.Combine(System.Runtime.InteropServices.RuntimeEnvironment.GetRuntimeDirectory(),missing.FileName.Split(',')[0]+".dll");
                    reason+="; runtimeFileExists="+File.Exists(file);
                    using var probe=File.OpenRead(file);reason+="; runtimeFileReadable="+(probe.ReadByte()>=0);
                }
            } catch(Exception diagnostic) { reason+="; diagnostics="+diagnostic.GetType().Name+":"+diagnostic.Message; }
        }
        await Reply(new {error=reason.Length>4096?reason[..4096]:reason});}
    finally{res.Close();}
    async Task<string> ReadBody(int limit) {
        if(req.ContentLength64>limit) throw new InvalidDataException("Request too large.");
        using var buffer=new MemoryStream();var bytes=new byte[8192];int count;
        while((count=await req.InputStream.ReadAsync(bytes))>0) {
            if(buffer.Length+count>limit) throw new InvalidDataException("Request too large.");
            buffer.Write(bytes,0,count);
        }
        return Encoding.UTF8.GetString(buffer.ToArray());
    }
    async Task<JsonDocument> ReadJson() => JsonDocument.Parse(await ReadBody(32768));
    static int RequiredInt(JsonElement input,string key) => input.TryGetProperty(key,out var value) && value.TryGetInt32(out int number) ? number : throw new ArgumentException($"Expected integer {key}.");
    async Task Reply(object payload){var data=Encoding.UTF8.GetBytes(JsonSerializer.Serialize(payload,jsonOptions));res.ContentType="application/json; charset=utf-8";res.ContentLength64=data.Length;await res.OutputStream.WriteAsync(data);}
}

// Private IPC adapter, never listens on a socket or opens files supplied by a project.
sealed class BridgeContext(string path,string body) {
    public BridgeRequest Request { get; } = new(path,body);
    public BridgeResponse Response { get; } = new();
}
sealed class BridgeRequest(string path,string body) {
    public string HttpMethod => path=="/health"?"GET":"POST";
    public Uri Url { get; } = new("http://127.0.0.1:8765"+path);
    public WebHeaderCollection Headers { get; } = new();
    public long ContentLength64 => Encoding.UTF8.GetByteCount(body);
    public Stream InputStream { get; } = new MemoryStream(Encoding.UTF8.GetBytes(body));
}
sealed class BridgeResponse {
    public int StatusCode { get; set; } = 200;
    public WebHeaderCollection Headers { get; } = new();
    public string ContentType { get; set; } = "application/json";
    public long ContentLength64 { get; set; }
    public MemoryStream OutputStream { get; } = new();
    public void Close() { }
}
